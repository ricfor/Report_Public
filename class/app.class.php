<?php 
#[AllowDynamicProperties]
class APP_Class{//inizializzazione della classe e dichiarazione dei parametri
			
			public $config;
            public $conn;

            public function __construct() { 
                // Percorso fisso del file di configurazione
                $configFile = __DIR__ . '/../config/config.json'; // oppure percorso assoluto
                $this->config = json_decode(file_get_contents($configFile), true);
            }




/*--  ESEGUE LA CONNESSIONE AL DB  SQLSERVER -------------------------------------------------------------------*/
			public function connect(){		
                $dbType = $this->config['dbType'];		
                $dbParams = $this->config['connParams'][$dbType ];
                $connectionInfo = [
                    "Database" => $dbParams['database'],
                    "UID"      => $dbParams['user'],
                    "PWD"      => $dbParams['password'],
                     "ReturnDatesAsStrings"=> true, 
                     "CharacterSet" => "UTF-8",
                     "FormatDecimals" => true
                ];

                $this->conn = sqlsrv_connect($dbParams['host'], $connectionInfo);

                if (!$this->conn) {
                    die(json_encode(sqlsrv_errors()));
                }
			}
/*-------------------------------------------------------------------------------------------------------------*/


/*-- CHIUDE LA CONNESSIONE COL DB  SQLSERVER ------------------------------------------------------------------*/
				 public function disconnect(){
					if ($this->conn) {
                        sqlsrv_close($this->conn);
                    }
				 }
/*-------------------------------------------------------------------------------------------------------------*/



    public function getConfig() {
        return $this->config;
    }



    public function getTranslations() {
        $translations = [];
        $this->connect();
        $sql = "SELECT * FROM [dbo].[config_translations]";

        $stmt = @sqlsrv_query($this->conn, $sql); // @ per evitare warning diretti

        if ($stmt === false) {
            // Recupera errore SQL Server
            $errors = sqlsrv_errors(SQLSRV_ERR_ERRORS);
            $errorMsg = "[getTranslations] Errore SQL: " . json_encode($errors);

            // Logga l’errore su file (inserisci il percorso che preferisci)
            error_log($errorMsg, 3, __DIR__ . '/../error_app.log');

            // Ritorna un oggetto vuoto ma senza interrompere l’esecuzione
            $this->disconnect();
            return [];
        }

        while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            // Converti eventuali campi stringa in UTF-8
            foreach ($row as $k => $v) {
                if (is_string($v)) {
                    $row[$k] = mb_convert_encoding($v, 'UTF-8', 'auto');
                }
            }

            $section = $row['section'] ?? 'default';
            $ref     = $row['reference'] ?? 'unknown';

            unset($row['section'], $row['reference']);
            $translations[$section][$ref] = $row;
        }

        sqlsrv_free_stmt($stmt);
        $this->disconnect();

        return $translations;
    }






// esempio per recorset singolo tipo grid o chart
//      $result = $OBJ->getData("my_chart_grid_procedure", ["2024-09-26 07:12:00", "2024-09-26 08:12:00"]);
// esempio per recorset multipli tipo dashboard
//      $result = $OBJ->getData("my_dashboard", ["2024-09-26 07:12:00", "2024-09-26 08:12:00"], false);


public function getData($spName, $params = [], $useConfig = true) {
    $this->connect();
    $results = [];
    $escapedParams = [];

    // 🔹 Preparo parametri testuali come in getData()
    foreach ($params as $p) {
        if ($p === null) {
            continue; // ignoro parametri nulli
        } elseif ($p === "") {
            $escapedParams[] = "''"; // stringa vuota
        } else {
            $escapedParams[] = "'" . str_replace("'", "''", $p) . "'";
        }
    }

    // 🔹 Costruisco query finale con parametri
    $sql = "EXEC $spName";
    if (!empty($escapedParams)) {
        $sql .= " " . implode(", ", $escapedParams);
    }

    // 🔹 DEBUG: log query eseguita
    error_log("[executeProcedure] SQL: $sql");

    $stmt = sqlsrv_query($this->conn, $sql);
    if ($stmt === false) {
        $errors = print_r(sqlsrv_errors(), true);
        error_log("[executeProcedure] ERROR: $errors");
        $this->disconnect();
        return ["error" => $errors];
    }



    // 🔹 Se uso configurazione JSON (modalità per grafici e grid)
    if ($useConfig) {
        if (stripos($spName, 'chart') !== false) {
            $configPath = __DIR__ . "/../data/chart/{$spName}.json";
        } else {
            $configPath = __DIR__ . "/../data/grid/{$spName}.json";
        }

        $columns = [];
        if (file_exists($configPath)) {
            $table_config = json_decode(file_get_contents($configPath), true);
            $columns = $table_config['columns'];
        }

        $rows = [];
        $id = 1;

        while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            $ordered = [];
            foreach ($columns as $colName) {
                $ordered[] = $row[$colName] ?? null;
            }
            $rows[] = [
                "id"   => $id++,
                "data" => $ordered
            ];
        }

        $results = [
            "rows" => $rows,
            "debug_sql" => $sql
        ];
    } 
    else {
        // 🔹 Modalità multipli recordset (modalità per dashboard )
        do {
            $dataset = [];
            while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
                $dataset[] = $row;
            }
            if (!empty($dataset)) {
                $results[] = $dataset;
            }
        } while (sqlsrv_next_result($stmt));
    }

    sqlsrv_free_stmt($stmt);
    $this->disconnect();

    return $results;
}











public function modify_data($data) {
    $menuid   = $data['menuid'] ?? null;
    $field_id = $data['field_id'] ?? null;
    $id       = $data['id'] ?? null;
    $field    = $data['field'] ?? null;
    $value    = $data['value'] ?? null;
    $mode     = strtolower($data['mode'] ?? 'update');

    if (!$menuid) {
        return ["error" => "Parametri obbligatori mancanti: " . json_encode($data)];
    }

    // ottengo il nome effettivo della tabella
    $tablename = stripos($menuid, "get_") === 0 ? substr($menuid, 4) : $menuid;

    error_log("[modify_data] mode=$mode tablename=$tablename field=$field id=$id value=$value");

    try {
        $this->connect();

        switch ($mode) {
            case "update":
                if (!$id || !$field) {
                    return ["error" => "Update richiede id e field"];
                }
                $sql = "UPDATE $tablename SET $field = '" . str_replace("'", "''", $value) . "' WHERE $field_id = '" . str_replace("'", "''", $id) . "'";
                break;

            case "insert":
                if (empty($data['values']) || !is_array($data['values'])) {
                    return ["error" => "Insert richiede un array values"];
                }
                $columns = implode(", ", array_keys($data['values']));
                $escapedValues = array_map(function($v) {
                    return $v === null ? "NULL" : "'" . str_replace("'", "''", $v) . "'";
                }, array_values($data['values']));
                $valuesStr = implode(", ", $escapedValues);
                $sql = "INSERT INTO $tablename ($columns) VALUES ($valuesStr)";
                break;

            case "delete":
                if (!$id) {
                    return ["error" => "Delete richiede id"];
                }
                $sql = "DELETE FROM $tablename WHERE $field_id = '" . str_replace("'", "''", $id) . "'";
                break;

            default:
                return ["error" => "Mode non supportato: $mode"];
        }

        error_log("[modify_data] SQL: $sql");

        $stmt = sqlsrv_query($this->conn, $sql);

        if ($stmt === false) {
            $errors = sqlsrv_errors();
            error_log("[modify_data] SQL error: " . print_r($errors, true));
            return [
                "error"     => "Errore SQL",
                "details"   => $errors,
                "debug_sql" => $sql   // 🔹 sempre restituito
            ];
        }

        if ($mode === "insert") {
            $identitySql = "SELECT SCOPE_IDENTITY() AS new_id";
            $identityStmt = sqlsrv_query($this->conn, $identitySql);
            $newId = null;
            if ($identityStmt && ($row = sqlsrv_fetch_array($identityStmt, SQLSRV_FETCH_ASSOC))) {
                $newId = $row['new_id'];
            }
            sqlsrv_free_stmt($identityStmt);
            sqlsrv_free_stmt($stmt);
            $this->disconnect();
            return [
                "success"   => true,
                "message"   => "Record inserito",
                "id"        => $newId,
                "debug_sql" => $sql   // 🔹 sempre restituito
            ];
        }

        sqlsrv_free_stmt($stmt);
        $this->disconnect();

        return [
            "success"   => true,
            "message"   => ucfirst($mode) . " eseguito con successo",
            "debug_sql" => $sql   // 🔹 sempre restituito
        ];

    } catch (Exception $e) {
        error_log("[modify_data] Exception: " . $e->getMessage());
        return [
            "error"     => $e->getMessage(),
            "debug_sql" => $sql ?? null   // 🔹 se disponibile
        ];
    }
}















/*-------------------------------------------------------------------------------------------------*/
}// end class


?>