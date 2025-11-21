<?php
    require_once(__DIR__ . '/../class/app.class.php');

    $OBJ = new APP_Class();

    //----------------------------------------------
    // Gestione log errori
    //----------------------------------------------

    /*-- inizio gestione log errori ------------------------------------------*/
    $logFile = dirname(__DIR__).'/error_'.pathinfo(__FILE__, PATHINFO_FILENAME).'.log';

    // se debug disabilitato, cancella i log 
    if (empty($OBJ->config['debugEnabled'])) {
        // cartella principale del sito
       // $rootDir = __DIR__ . "/.."; // se la classe sta in /backend, risali di uno
        foreach (glob(dirname(__DIR__) . "/*.log") as $logFile) {
            @unlink($logFile);
        }
    }

    // imposta error_log specifico per table_creation, solo se debug abilitato
    if (!empty($OBJ->config['debugEnabled'])) {
        error_reporting(E_ERROR | E_CORE_ERROR | E_COMPILE_ERROR | E_USER_ERROR);
        ini_set('display_errors', 1);
        ini_set('log_errors', 1);
       //ini_set('error_log', dirname(__FILE__).'/error_'.pathinfo(__FILE__, PATHINFO_FILENAME).'.log');
        ini_set('error_log', $logFile);
    } else {
        error_reporting(E_ERROR | E_CORE_ERROR | E_COMPILE_ERROR | E_USER_ERROR);
        ini_set('display_errors', 0);
        ini_set('log_errors', 0);
    }
    /*-- fine gestione log errori ------------------------------------------*/

    //per testare :
    //http://localhost/data/table_creation.php?dbName=NomeDatabase&reportType=Tipo_Report


    //----------------------------------------------
    // Lettura parametri
    //----------------------------------------------
    //per testare :
    //http://localhost/data/table_creation.php?dbName=NomeDatabase&reportType=Tipo_Report

    $request = json_decode(file_get_contents("php://input"), true) ?: $_REQUEST;

   
    $dbName = $request['dbName'] ?? null;
    $reportType = $request['reportType'] ?? null;

    // ==== solo per debug ====
    //    $result = ["dbName" => $dbName,"reportType" => $reportType ];
    // ==== solo per debug ====

    if (!$dbName) {
        http_response_code(400);
        echo json_encode(["error" => "Missing dbName"]);
        exit;
    }


    // 🔹 Debug: log parametri ricevuti
    error_log("[table_creation.php] dbName: $dbName, reportType: " . json_encode($reportType));


    //----------------------------------------------
    //  Esecuzione file SQL
    //----------------------------------------------

    try {
        $OBJ->connect();

        // Lista dei file SQL da eseguire
        $sqlFiles = [
            dirname(__DIR__) . "/install/tab_{$reportType}.sql",
            dirname(__DIR__) . "/install/sp_{$reportType}.sql",
            dirname(__DIR__) . "/install/translations.sql"
        ];

        $allResults = []; // risultati cumulativi

        foreach ($sqlFiles as $sqlFile) {
                if (!file_exists($sqlFile)) {
                    throw new Exception("File SQL non trovato: $sqlFile");
                }

                $sql = file_get_contents($sqlFile);
                // 🔧 Forza conversione in UTF-8 rimuovendo eventuale BOM o caratteri non validi
                $sql = mb_convert_encoding($sql, 'UTF-8', 'UTF-8, UTF-16, ISO-8859-1, Windows-1252');
                
                if (empty($sql)) {
                    throw new Exception("Il file SQL è vuoto: $sqlFile");
                }

                // Split dei batch separati da "GO"
                $queries = preg_split('/\bGO\b/i', $sql);
                $fileResults = [];

                foreach ($queries as $q) {
                    $trimmed = trim($q);
                    if ($trimmed === '') continue;

                    $stmt = sqlsrv_query($OBJ->conn, $trimmed);
                    if (!$stmt) {
                        throw new Exception("Errore in $sqlFile:\n" . print_r(sqlsrv_errors(), true) . "\nQuery:\n$trimmed");
                    }

                    $rows = [];
                    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
                        $rows[] = $row;
                    }
                    $fileResults[] = [
                        "query" => $trimmed,
                        "rows" => $rows
                    ];

                    sqlsrv_free_stmt($stmt);
                }

                // Aggiunge il risultato di questo file all’array cumulativo
                $allResults[] = [
                    "file" => basename($sqlFile),
                    "queriesExecuted" => count($fileResults),
                    "results" => $fileResults
                ];
            }

            $OBJ->disconnect();

            // Output finale JSON
            $result = [
                "status" => "success",
                "executedFiles" => array_map('basename', $sqlFiles),
                "totalFilesExecuted" => count($sqlFiles),
                "data" => $allResults
            ];


        // 🔹 Debug: log risultato prima di inviarlo al frontend
        error_log("[table_creation.php] result: " . json_encode($result));

        header('Content-Type: application/json');
        echo json_encode($result, JSON_PRETTY_PRINT);
    } catch (Exception $e) {
        error_log("[table_creation.php] Exception: " . $e->getMessage());
        echo json_encode(["error" => $e->getMessage()]);
    }