<?php
declare(strict_types=1);

namespace Habit\Notifications;

use Habit\Models\PushSubscription;

/** Builds the Uzbek texts and delivers one message to all devices of a user. */
final class Notifier
{
    private const EMOJI = [
        'target' => '🎯', 'star' => '⭐', 'flame' => '🔥', 'trophy' => '🏆', 'medal' => '🏅', 'crown' => '👑',
        'rocket' => '🚀', 'zap' => '⚡', 'flag' => '🚩', 'mountain' => '⛰️', 'gem' => '💎', 'shield' => '🛡️',
        'lightbulb' => '💡', 'key' => '🔑', 'dumbbell' => '💪', 'footprints' => '🚶', 'bike' => '🚴', 'waves' => '🏊',
        'volleyball' => '🏐', 'biceps' => '💪', 'timer' => '⏱️', 'activity' => '📈', 'weight' => '⚖️', 'kayak' => '🛶',
        'tent' => '⛺', 'droplets' => '💧', 'bed' => '🛏️', 'heart' => '❤️', 'heart-pulse' => '💓', 'pill' => '💊',
        'stethoscope' => '🩺', 'syringe' => '💉', 'eye' => '👁️', 'ear' => '👂', 'bone' => '🦴', 'thermometer' => '🌡️',
        'wind' => '🌬️', 'smile' => '😊', 'cigarette-off' => '🚭', 'alarm' => '⏰', 'apple' => '🍎', 'utensils' => '🍽️',
        'salad' => '🥗', 'carrot' => '🥕', 'banana' => '🍌', 'cherry' => '🍒', 'egg' => '🥚', 'fish' => '🐟', 'milk' => '🥛',
        'soup' => '🍲', 'wheat' => '🌾', 'chef' => '👨‍🍳', 'coffee' => '☕', 'cup' => '🥤', 'candy-off' => '🍬',
        'pizza' => '🍕', 'book' => '📚', 'languages' => '🗣️', 'graduation' => '🎓', 'brain' => '🧠', 'pen' => '✍️',
        'notebook' => '📓', 'library' => '📚', 'calculator' => '🧮', 'flask' => '🧪', 'atom' => '⚛️', 'globe' => '🌍',
        'puzzle' => '🧩', 'code' => '💻', 'laptop' => '💻', 'briefcase' => '💼', 'presentation' => '📊', 'calendar' => '📅',
        'list' => '✅', 'clock' => '🕒', 'mail' => '✉️', 'mic' => '🎤', 'sunrise' => '🌅', 'sun' => '☀️', 'sunset' => '🌇',
        'moon' => '🌙', 'moon-star' => '🌙', 'hand-heart' => '🤲', 'hand-helping' => '🤝', 'candle' => '🌸',
        'sparkles' => '✨', 'house' => '🏠', 'shower' => '🚿', 'bath' => '🛁', 'brush' => '🧹', 'shirt' => '👕',
        'washing' => '🧺', 'trash' => '🗑️', 'hammer' => '🔨', 'leaf' => '🌿', 'sprout' => '🌱', 'trees' => '🌳',
        'flower' => '🌼', 'dog' => '🐶', 'cat' => '🐱', 'car' => '🚗', 'wallet' => '💰', 'piggy' => '🐷', 'coins' => '🪙',
        'banknote' => '💵', 'card' => '💳', 'trending' => '📈', 'cart' => '🛒', 'users' => '👥', 'baby' => '👶',
        'message' => '💬', 'call' => '📞', 'gift' => '🎁', 'music' => '🎵', 'headphones' => '🎧', 'guitar' => '🎸',
        'palette' => '🎨', 'camera' => '📷', 'film' => '🎬', 'gamepad' => '🎮', 'plane' => '✈️', 'map' => '🗺️',
        'phone' => '📵', 'phone-off' => '📵',
    ];

    public function __construct(private readonly WebPush $push)
    {
    }

    /** @return array<string,mixed> */
    public static function morning(): array
    {
        return ['title' => 'Xayrli tong! ☀️', 'body' => 'Bugungi odatlaringizni bajarishni unutmang.', 'url' => '/', 'tag' => 'morning'];
    }

    /** @return array<string,mixed> */
    public static function evening(): array
    {
        return ['title' => 'Kun yakunlanmoqda 🌙', 'body' => 'Bugungi natijalaringizni tekshirib chiqing.', 'url' => '/', 'tag' => 'evening'];
    }

    /** @param array{id:string,title:string,icon:string} $habit @return array<string,mixed> */
    public static function habit(array $habit): array
    {
        return [
            'title' => $habit['title'] . ' vaqti! ' . (self::EMOJI[$habit['icon']] ?? '🎯'),
            'body' => 'Bugun o‘z ustingizda ishlashni unutmang.',
            'url' => '/?odat=' . $habit['id'],
            'tag' => 'habit-' . $habit['id'],
        ];
    }

    /** @return array<string,mixed> */
    public static function test(): array
    {
        return ['title' => 'HABIT', 'body' => 'Bildirishnomalar muvaffaqiyatli ishlayapti.', 'url' => '/sozlamalar', 'tag' => 'test'];
    }

    /**
     * @param array<string,mixed> $payload
     * @return array{sent:int,retry:bool} retry is true when nothing was delivered but a later try may succeed
     */
    public function deliver(int $userId, array $payload): array
    {
        $sent = 0;
        $temporary = false;
        foreach (PushSubscription::forUser($userId) as $sub) {
            try {
                $status = $this->push->send($sub, $payload);
            } catch (\RuntimeException $e) {
                error_log('[HABIT push] ' . $e->getMessage());
                continue;
            }
            if ($status >= 200 && $status < 300) {
                $sent++;
            } elseif ($status === 404 || $status === 410) {
                PushSubscription::deleteById((int) $sub['id']); // the device unsubscribed
            } elseif ($status === 0 || $status === 429 || $status >= 500) {
                $temporary = true;
            }
        }
        return ['sent' => $sent, 'retry' => $sent === 0 && $temporary];
    }
}
