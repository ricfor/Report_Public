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

    //per testare :
    //http://localhost/data/get_data.php?spName=MiaStoredProc&params[rowId]=123&params[otherParam]=abc
    //data/pouring_detail&params[start]=2024-09-26 07%3A12%3A00&params[end]=2024-0926 08%3A12%3A00


    // Leggi i dati JSON inviati dal frontend
    $request = json_decode(file_get_contents("php://input"), true) ?: $_REQUEST;

    $spName = $request['spName'] ?? null;
    $params = $request['params'] ?? [];

    if (!$spName) {
        http_response_code(400);
        echo json_encode(["error" => "Missing spName"]);
        exit;
    }


    // 🔹 Debug: log parametri ricevuti
    error_log("[get_data.php] spName: $spName, params: " . json_encode($params));



    try {
        $result = $OBJ->getData($spName, $params);
        
        // 🔹 Debug: log risultato prima di inviarlo al frontend
        error_log("[get_data.php] result: " . json_encode($result));

        header('Content-Type: application/json');
        echo json_encode($result);
    } catch (Exception $e) {
        error_log("[get_data.php] Exception: " . $e->getMessage());
        echo json_encode(["error" => $e->getMessage()]);
    }