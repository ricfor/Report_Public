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


    // Leggi i dati JSON inviati dal frontend
    $data = json_decode(file_get_contents("php://input"), true) ?: $_REQUEST;


    // 🔹 Debug: log parametri ricevuti
    error_log("[update_grid.php] data: " . json_encode($data));

    try {
        $result = $OBJ->modify_data($data);

        // 🔹 Debug: log risultato prima di inviarlo al frontend
        error_log("[update_grid.php] result: " . json_encode($result));

        header('Content-Type: application/json');
        echo json_encode($result);
    } catch (Exception $e) {
        error_log("[update_grid.php] Exception: " . $e->getMessage());
        echo json_encode(["[update_grid.php] error" => $e->getMessage()]);
    }






/*
Update --------------------
body: JSON.stringify({
    tablename: menuId,
    field_id: "id",
    id: rId,
    field: columnName,
    value: nValue,
    mode: "update"
})

Insert----------------
body: JSON.stringify({
    tablename: "MyTable",
    field_id: "id",
    mode: "insert",
    values: { col1: "val1", col2: "val2", col3: 123 }
})

Delete-----------------
body: JSON.stringify({
    tablename: "MyTable",
    field_id: "id",
    id: 123,
    mode: "delete"
})
*/