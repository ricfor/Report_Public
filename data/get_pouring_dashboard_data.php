<?php
// QUESTO SCRIPT SERVE A RECUPERARE I DATI DALLE STORED PROCEDURE RELATIVE ALLA RAPPRESENTAZIONE DASHBOARD
// I DATI DI OUTPUT VENGONO APPOSITAMENTE TRASFORMATI IN JSON ADATTI ALLA DASHBOARD 
// NON LASCIARE RIGHE BIANCHE PRIMA DELLA DICHIARAZIONE PHP !!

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



    //per testare :
    //data/get_pouring_dashboard_data.php?spName=pouring_dashboard&params[start]=2024-09-26 07%3A12%3A00&params[end]=2024-09-26 08%3A12%3A00

    // Leggi i dati JSON inviati dal frontend
    $request = json_decode(file_get_contents("php://input"), true) ?: $_REQUEST;

/*/ //DECOMMENTARE PER DEBUG    COMMENTARE PER PRODUCTION
    ///for debug
    $jsonData='{
            "spName": "pouring_dashboard",
            "params": {
                    "start": "2024-09-26 07:12:00",
                    "end": "2024-09-26 08:12:00"
                }
    }';

    $request = json_decode($jsonData, true);///for debug

    //print_r($request); ///for debug
/**/ //DECOMMENTARE PER DEBUG    COMMENTARE PER PRODUCTION


    $spName = $request['spName'] ?? null;
    $params = $request['params'] ?? [];

    if (!$spName) {
        http_response_code(400);
        echo json_encode(["error" => "Missing spName"]);
        exit;
    }


    header('Content-Type: application/json');

    // Chiama fetchData per ottenere il risultato della query
    $result = $OBJ->getData($spName, $params, false);
    //$result = callProcedure($spName, $params );

    if (!$result) {
        echo json_encode(['error' => 'Database query failed']);
        echo ']';
        exit;
    }

     // Array finale che conterrà il JSON formattato
     $finalOutput = [
        "requestData" => $request,
        "KPIValues" => [],
        "Production" => [],
        "Details" => []
    ];

    // Processa ogni recordset in base al formato JSON desiderato
    foreach ($result as $index => $recordset) {
        switch ($index) {
            case 0:
                // Primo recordset - Dati KPI
                foreach ($recordset as $row) {
                    $finalOutput["KPIValues"][] = [
                        "kpi1" => (int)$row["kpi1"],
                        "kpi2" => (int)$row["kpi2"],
                        "kpi3" => (float)$row["kpi3"],
                        "kpi4" => (float)$row["kpi4"],
                        "kpi5" => (int)$row["kpi5"],
                        "kpi6" => (int)$row["kpi6"],
                        "kpi7" => (float)$row["kpi7"],
                        "kpi8" => (float)$row["kpi8"]
                    ];
                }
                break;

            case 1:
                // Secondo recordset - Produzione
                foreach ($recordset as $row) {
                    $finalOutput["Production"][] = [
                        $row["modelcode"],
                        (float)$row["items"],
                        (float)$row["sum_modelweight"]
                    
                    ];
                }
                break;

            case 2:
                // Terzo recordset - Dettagli
                foreach ($recordset as $row) {
                    $finalOutput["Details"][] = [
                        "timestamp" => (int)$row["timestamp"],
                        "diffs" => (float)$row["diffs"],
                        "cadence" => (float)$row["cadence"],
                        "items_counter" => (float)$row["items_counter"]
                    ];
                }
                break;

            default:
                // Gestione di eventuali recordset aggiuntivi non previsti
                break;
        }
    }

    // Stampa il JSON finale
    echo json_encode($finalOutput, JSON_PRETTY_PRINT);






