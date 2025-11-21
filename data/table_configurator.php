<?php

require_once(__DIR__ . '/../class/app.class.php');
$OBJ = new APP_Class();

// gestione log errori
$logFile = dirname(__DIR__).'/error_'.pathinfo(__FILE__, PATHINFO_FILENAME).'.log';
if (!empty($OBJ->config['debugEnabled'])) {
    error_reporting(E_ERROR | E_CORE_ERROR | E_COMPILE_ERROR | E_USER_ERROR);
    ini_set('display_errors', 1);
    ini_set('log_errors', 1);
    ini_set('error_log', $logFile);
} else {
    error_reporting(E_ERROR | E_CORE_ERROR | E_COMPILE_ERROR | E_USER_ERROR);
    ini_set('display_errors', 0);
    ini_set('log_errors', 0);
}

// Leggi i dati JSON inviati dal frontend
$request = json_decode(file_get_contents("php://input"), true) ?: $_REQUEST;
$spName = $request['spName'] ?? null;

error_log("[get_data.php] spName: $spName");

if (!$spName) {
    http_response_code(400);
    echo json_encode(["error" => "Missing spName"]);
    exit;
}

$OBJ->connect();

$columns  = [];
$hidden   = [];
$headers  = [];
$widths   = [];
$aligns   = [];
$types    = [];
$sortings = [];

// 🔹 Prima prova: sp_describe_first_result_set
try {
    $describeSQL = "EXEC sp_describe_first_result_set @tsql = N'EXEC $spName', @params = NULL, @include_browse_information = 1";
    $stmt = sqlsrv_query($OBJ->conn, $describeSQL);

    if ($stmt === false) {
        throw new Exception("sp_describe_first_result_set failed");
    }

    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $colName = $row['name'] ?? 'unknown';
        $columns[] = $colName;
    }
    sqlsrv_free_stmt($stmt);

} catch (Exception $e) {
    // 🔹 Fallback: genera parametri dummy
    $paramsQuery = "SELECT p.name, t.name AS type_name
                    FROM sys.parameters p
                    JOIN sys.types t ON p.user_type_id = t.user_type_id
                    WHERE object_id = OBJECT_ID('$spName')
                    ORDER BY p.parameter_id";

    $stmt = sqlsrv_query($OBJ->conn, $paramsQuery);
    $dummyParams = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        switch(strtolower($row['type_name'])) {
            case 'int':
            case 'bigint':
            case 'smallint':
                $dummyParams[$row['name']] = 0; break;
            case 'datetime':
            case 'date':
                $dummyParams[$row['name']] = '1900-01-01'; break;
            default:
                $dummyParams[$row['name']] = ''; break;
        }
    }
    sqlsrv_free_stmt($stmt);

    $paramPlaceholders = [];
    $paramValues = [];
    foreach ($dummyParams as $pName => $pValue) {
        $paramPlaceholders[] = '?';
        $paramValues[] = $pValue;
    }

    $sql = "EXEC $spName " . implode(', ', $paramPlaceholders);
    $stmt = sqlsrv_prepare($OBJ->conn, $sql, $paramValues);
    if (!$stmt || !sqlsrv_execute($stmt)) {
        echo json_encode([
            "error" => sqlsrv_errors(),
            "script" => $sql
        ]);
        exit;
    }

    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        foreach ($row as $colName => $val) {
            if (!in_array($colName, $columns)) {
                $columns[] = $colName;
            }
        }
    }
    sqlsrv_free_stmt($stmt);
}

$OBJ->disconnect();

// 🔹 Costruzione JSON di output
if (stripos($spName, 'chart') !== false) {
    $count = count($columns);
    $config = [
        "chart_type" => "linear",
        "columns" => $columns,
        "min" => array_fill(0, $count, null),
        "max" => array_fill(0, $count, null),
        "ltype" => array_merge([null], array_fill(1, $count - 1, "spline")),
        "ltwidth" => array_merge([0], array_fill(1, $count - 1, 2)),
        "dashStyle" => array_merge([null], array_fill(1, $count - 1, "Solid")),
        "color" => array_merge([null], array_fill(1, $count - 1, "#0000FF")),
        "yAxis" => array_merge([null], range(0, $count - 2))
    ];
} else {
    // output standard
    $hidden   = array_fill(0, count($columns), false);
    $headers  = array_fill(0, count($columns), "");
    $widths   = array_fill(0, count($columns), "100");
    $aligns   = array_fill(0, count($columns), "center");
    $types    = array_fill(0, count($columns), "ro");
    $sortings = array_fill(0, count($columns), "str");

    $config = [
        "columns"  => $columns,
        "hidden"   => $hidden,
        "headers"  => $headers,
        "widths"   => $widths,
        "aligns"   => $aligns,
        "types"    => $types,
        "sortings" => $sortings
    ];
}

header("Content-Type: application/json; charset=UTF-8");
echo json_encode($config, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);

?>
