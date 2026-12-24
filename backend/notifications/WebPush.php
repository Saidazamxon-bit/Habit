<?php
declare(strict_types=1);

namespace Habit\Notifications;

use Habit\Config\Env;

/**
 * Web Push sender without external libraries.
 * Payload encryption: RFC 8291 (aes128gcm, RFC 8188). Authentication: VAPID, RFC 8292.
 */
final class WebPush
{
    private const SPKI_PREFIX = '3059301306072a8648ce3d020106082a8648ce3d030107034200';

    private ?\CurlHandle $curl = null;
    /** @var array<string,string> audience => Authorization header */
    private array $authCache = [];

    public function __construct(
        private readonly string $publicKey,
        private readonly string $privateKey,
        private readonly string $subject,
    ) {
    }

    public static function fromEnv(): ?self
    {
        $public = Env::get('VAPID_PUBLIC_KEY');
        $private = Env::get('VAPID_PRIVATE_KEY');
        return $public !== '' && $private !== ''
            ? new self($public, $private, Env::get('VAPID_SUBJECT', Env::get('APP_URL')))
            : null;
    }

    /**
     * @param array{endpoint:string,public_key:string,auth_token:string} $sub
     * @param array<string,mixed> $payload
     * @return int HTTP status; 0 when the push service could not be reached.
     */
    public function send(array $sub, array $payload, int $ttl = 3600): int
    {
        $body = self::encrypt(
            json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            self::b64decode($sub['public_key']),
            self::b64decode($sub['auth_token']),
        );
        $this->curl ??= curl_init();
        curl_setopt_array($this->curl, [
            CURLOPT_URL => $sub['endpoint'],
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 10,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/octet-stream',
                'Content-Encoding: aes128gcm',
                'TTL: ' . $ttl,
                'Urgency: high',
                'Authorization: ' . $this->authorization($sub['endpoint']),
                'Expect:',
            ],
        ]);
        $response = curl_exec($this->curl);
        $status = (int) curl_getinfo($this->curl, CURLINFO_RESPONSE_CODE);
        if ($response === false || $status >= 400) {
            error_log(sprintf(
                '[HABIT push] %s -> %d %s',
                parse_url($sub['endpoint'], PHP_URL_HOST),
                $status,
                $response === false ? curl_error($this->curl) : substr((string) $response, 0, 200),
            ));
        }
        return $response === false ? 0 : $status;
    }

    /** $salt and $ephemeral are injectable only for the RFC 8291 test vector. */
    public static function encrypt(
        string $plaintext,
        string $userPublic,
        string $userAuth,
        ?string $salt = null,
        ?\OpenSSLAsymmetricKey $ephemeral = null,
    ): string {
        $salt ??= random_bytes(16);
        $ephemeral ??= self::newKey();
        $serverPublic = self::rawPublic($ephemeral);
        $peer = openssl_pkey_get_public(self::publicPem($userPublic));
        $secret = $peer ? openssl_pkey_derive($peer, $ephemeral) : false;
        if ($secret === false) {
            throw new \RuntimeException('ECDH failed: ' . openssl_error_string());
        }
        $secret = str_pad($secret, 32, "\0", STR_PAD_LEFT);

        $ikm = hash_hkdf('sha256', $secret, 32, "WebPush: info\0" . $userPublic . $serverPublic, $userAuth);
        $cek = hash_hkdf('sha256', $ikm, 16, "Content-Encoding: aes128gcm\0", $salt);
        $nonce = hash_hkdf('sha256', $ikm, 12, "Content-Encoding: nonce\0", $salt);

        $tag = '';
        // 0x02 marks the last (and only) record.
        $cipher = openssl_encrypt($plaintext . "\x02", 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag);
        return $salt . pack('N', 4096) . chr(strlen($serverPublic)) . $serverPublic . $cipher . $tag;
    }

    private function authorization(string $endpoint): string
    {
        $u = parse_url($endpoint);
        $audience = $u['scheme'] . '://' . $u['host'] . (isset($u['port']) ? ':' . $u['port'] : '');
        return $this->authCache[$audience] ??= $this->vapidHeader($audience);
    }

    private function vapidHeader(string $audience): string
    {
        $input = self::b64encode('{"typ":"JWT","alg":"ES256"}') . '.' . self::b64encode(json_encode([
            'aud' => $audience,
            'exp' => time() + 12 * 3600,
            'sub' => $this->subject,
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES));
        $key = openssl_pkey_get_private(self::privatePem(self::b64decode($this->privateKey), self::b64decode($this->publicKey)));
        if ($key === false || !openssl_sign($input, $der, $key, OPENSSL_ALGO_SHA256)) {
            throw new \RuntimeException('VAPID signing failed; check the VAPID keys.');
        }
        return 'vapid t=' . $input . '.' . self::b64encode(self::derToRaw($der)) . ', k=' . $this->publicKey;
    }

    /** ASN.1 ECDSA signature -> fixed 64-byte r||s, as JWS requires. */
    private static function derToRaw(string $der): string
    {
        $offset = 2; // P-256 signatures always fit a one-byte SEQUENCE length
        $out = '';
        for ($i = 0; $i < 2; $i++) {
            $len = ord($der[$offset + 1]);
            $out .= str_pad(ltrim(substr($der, $offset + 2, $len), "\0"), 32, "\0", STR_PAD_LEFT);
            $offset += 2 + $len;
        }
        return $out;
    }

    public static function newKey(): \OpenSSLAsymmetricKey
    {
        $key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
        if ($key === false) {
            throw new \RuntimeException('EC key generation failed: ' . openssl_error_string());
        }
        return $key;
    }

    public static function rawPublic(\OpenSSLAsymmetricKey $key): string
    {
        $ec = openssl_pkey_get_details($key)['ec'];
        return "\x04" . str_pad($ec['x'], 32, "\0", STR_PAD_LEFT) . str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
    }

    public static function rawPrivate(\OpenSSLAsymmetricKey $key): string
    {
        return str_pad(openssl_pkey_get_details($key)['ec']['d'], 32, "\0", STR_PAD_LEFT);
    }

    public static function privatePem(string $d, string $public): string
    {
        return self::pem('EC PRIVATE KEY', hex2bin('30770201010420') . $d . hex2bin('a00a06082a8648ce3d030107a144034200') . $public);
    }

    private static function publicPem(string $public): string
    {
        return self::pem('PUBLIC KEY', hex2bin(self::SPKI_PREFIX) . $public);
    }

    private static function pem(string $label, string $der): string
    {
        return "-----BEGIN $label-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END $label-----\n";
    }

    public static function b64encode(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }

    public static function b64decode(string $text): string
    {
        return (string) base64_decode(strtr($text, '-_', '+/'));
    }
}
