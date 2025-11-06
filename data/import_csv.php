<?php
    require_once(__DIR__ . '/../class/app.class.php');

    $OBJ = new APP_Class();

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

    // imposta error_log specifico per get_data, solo se debug abilitato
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


    header('Content-Type: application/json');

    // 🔹 log POST e FILES per debug
    error_log("POST: " . print_r($_POST, true));
    error_log("FILES: " . print_r($_FILES, true));

    // verifica upload file
    if (!isset($_FILES['csvfile']) || $_FILES['csvfile']['error'] !== UPLOAD_ERR_OK) {
        echo json_encode(["success" => false, "error" => "Errore upload file"]);
        exit;
    }

    // il menu id mi serve per capire in quale tabella vanno importati i dati
    $menuid = $_POST['menuid'] ?? null;
    if (!$menuid) {
        echo json_encode(["success" => false, "error" => "MenuID mancante"]);
        exit;
    }

    // leggo la configurazione colonne da g_config in base al menuid
    $configPath = __DIR__ . "/../data/grid/{$menuid}.json";
    if (!file_exists($configPath)) {
        echo json_encode(["success" => false, "error" => "Config non trovata"]);
        exit;
    }

    $table_config = json_decode(file_get_contents($configPath), true);
    $columns = $table_config['columns'] ?? [];
        // filtra colonne: escludi quelle che iniziano con fn_ o action_ che fanno parte della stored proc e non della tabella
        $filteredColumns = [];

        foreach ($columns as $i => $col) {
            if (stripos($col, "fn_") === 0 || stripos($col, "action_") === 0) {
                continue; // salta questa colonna
            }
            $filteredColumns[] = $col;
        }


    // ottengo il nome effettivo della tabella togliendo il get_ dal nome della stored proc
    $tablename = $menuid;
    if (stripos($tablename, "get_") === 0) {
        $tablename = substr($tablename, 4); // rimuove "get_"
    }

    if (empty($filteredColumns)) {
        echo json_encode(["success" => false, "error" => "Nessuna colonna definita in g_config"]);
        exit;
    }

    // 🔹 leggi CSV
    $csvFile = $_FILES['csvfile']['tmp_name'];
    $handle = fopen($csvFile, "r");
    if (!$handle) {
        echo json_encode(["success" => false, "error" => "Impossibile aprire il CSV"]);
        exit;
    }


    $delimiter = $OBJ->config['csvDelimiter']; // leggo il csvDelimiter dal file di config dell'app

    // salta header (prima riga con le intestazioni di colonna)
    // considero il ; come delimitatore
    $header = fgetcsv($handle, 10000, $delimiter);

    // connessione DB
    $OBJ = new APP_Class();
    $OBJ->connect();
    $conn = $OBJ->conn;
    
    sqlsrv_query($conn, "SET IDENTITY_INSERT $tablename ON");

// esegui gli insert qui



    // loop di lettura delle effettive righe dati del CSV
    while (($data = fgetcsv($handle, 10000, $delimiter)) !== FALSE) {
        $values = [];

        foreach ($filteredColumns as $i => $col) {
            $val = $data[$i] ?? null;    
            if ($val === null || $val === '') {
                $values[] = "''";
            } elseif (is_numeric($val)) {
                $values[] = $val; // numerici senza apici
            } else {
                $values[] = "'" . str_replace("'", "''", $val) . "'"; // escape apici singoli
            }
        }

        // costruisci query estesa
        $extendedSql = "INSERT INTO $tablename (" . implode(",", $filteredColumns) . ") VALUES (" . implode(",", $values) . ");";

        // log query per debug
        error_log("QUERY1: " . $extendedSql);

        // esegui query
        if (!sqlsrv_query($conn, $extendedSql)) {
            error_log("Errore query ??: " . print_r(sqlsrv_errors(), true));
            sqlsrv_query($conn, "SET IDENTITY_INSERT $tablename OFF");
            echo json_encode(["success" => false, "error" => "Errore durante insert"]);
            exit;
        }

    }
    fclose($handle);
    sqlsrv_query($conn, "SET IDENTITY_INSERT $tablename OFF");

    sqlsrv_close($conn);

    echo json_encode(["success" => true]);

