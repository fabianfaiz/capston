<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Konfigurasi database MySQL InfinityFree
// Ganti DB_PASS dengan password MySQL Anda di dashboard InfinityFree
$DB_HOST = 'sql210.infinityfree.com';
$DB_PORT = 3306;
$DB_NAME = 'if0_43777122_capston';
$DB_USER = 'if0_43777122';
$DB_PASS = 'kD2cw18UpTQWdZ';

try {
    $pdo = new PDO(
        "mysql:host=$DB_HOST;port=$DB_PORT;dbname=$DB_NAME;charset=utf8mb4",
        $DB_USER,
        $DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
        ]
    );

    // Tabel penyimpanan key-value untuk sinkronisasi otomatis frontend React
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `app_kv_store` (
            `kv_key` varchar(120) NOT NULL,
            `kv_value` longtext,
            `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (`kv_key`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Database connection failed']);
    exit;
}

$action = $_GET['action'] ?? '';

if ($action === 'health') {
    echo json_encode(['ok' => true, 'database' => $DB_NAME]);
    exit;
}

if ($action === 'kv') {
    $key = $_GET['key'] ?? '';
    if ($key === '') {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Missing key']);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $stmt = $pdo->prepare('SELECT kv_value FROM app_kv_store WHERE kv_key = ?');
        $stmt->execute([$key]);
        $row = $stmt->fetch();
        if (!$row) {
            echo json_encode(['ok' => true, 'data' => null]);
            exit;
        }
        $decoded = json_decode($row['kv_value'], true);
        $data = (json_last_error() === JSON_ERROR_NONE) ? $decoded : $row['kv_value'];
        echo json_encode(['ok' => true, 'data' => $data]);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = file_get_contents('php://input');
        $stmt = $pdo->prepare('
            INSERT INTO app_kv_store (kv_key, kv_value)
            VALUES (?, ?)
            ON DUPLICATE KEY UPDATE kv_value = VALUES(kv_value)
        ');
        $stmt->execute([$key, $body]);
        echo json_encode(['ok' => true]);
        exit;
    }
}

http_response_code(404);
echo json_encode(['ok' => false, 'error' => 'Unknown action']);
