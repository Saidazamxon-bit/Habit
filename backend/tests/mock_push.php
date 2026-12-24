<?php
// Fake push service for tests. /gone/... answers 410, /down/... 503, anything else 201 and logs the request.
if (str_starts_with($_SERVER['REQUEST_URI'], '/gone/')) { http_response_code(410); return; }
if (str_starts_with($_SERVER['REQUEST_URI'], '/down/')) { http_response_code(503); return; }
file_put_contents(getenv('MOCK_LOG'), json_encode([
    'path' => $_SERVER['REQUEST_URI'],
    'auth' => $_SERVER['HTTP_AUTHORIZATION'] ?? '',
    'encoding' => $_SERVER['HTTP_CONTENT_ENCODING'] ?? '',
    'ttl' => $_SERVER['HTTP_TTL'] ?? '',
    'body' => base64_encode(file_get_contents('php://input')),
]) . "\n", FILE_APPEND);
http_response_code(201);
