<?php
	//error_reporting(E_ALL ^ E_NOTICE);
	error_reporting(E_ERROR | E_CORE_ERROR | E_COMPILE_ERROR | E_USER_ERROR);
	ini_set('log_errors', true);
	ini_set('error_log', dirname(__FILE__).'/error_'.pathinfo(__FILE__, PATHINFO_FILENAME).'.log');
	/*-- fine gestione log errori ------------------------------------------*/
require_once('class/app.class.php');

// Creo oggetto con config.json
$OBJ = new APP_Class();


// Carico il file di configurazione JSON
$config = $OBJ->getConfig();
$defaultLang = $config['defaultLanguage'] ?? 'en';

// Estraggo tutte le traduzioni
$translations = $OBJ->getTranslations();

// Ricavo la traduzione EN di "title" come titolo pagina
$pageTitle = $translations ['layout']['titolo applicazione']['en'] ?? 'Applicazione';


//echo '<pre>'; print_r($translations); echo '</pre>'; exit;

?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title><?= htmlspecialchars($pageTitle ?? 'Applicazione') ?></title>
    <link rel="icon" href="codebase/PROGELTA.ico" type="image/x-icon" />
    <link rel="stylesheet" href="codebase/skins/web/dhtmlx.css">

    <!-- Font Awesome CSS -->
    <link rel="stylesheet" type="text/css" href="codebase/fonts/fontawesome-free-6.6.0-web/css/all.min.css">
    <link rel="stylesheet" type="text/css" href="codebase/fonts/font_roboto/roboto.css"/>
    <link rel="stylesheet" type="text/css" href="codebase/fonts/font_awesome/css/font-awesome.min.css"/>
    
    <!--  CSS  necessari per grafici dashboard -->
    <link rel="stylesheet" type="text/css" href="codebase/Highcharts-11.4.8/code/css/highcharts.css">
    <link rel="stylesheet" type="text/css" href="codebase/Highcharts-Dashboards-2.3.0/code/css/datagrid.css">
    <link rel="stylesheet" type="text/css" href="codebase/Highcharts-Dashboards-2.3.0/code/css/dashboards.css">

    <!-- Custom CSS ( necessari per grafici dashboard ) -->
    <link type="text/css" href="codebase/custom_dashboard.css" rel="stylesheet">

    <!-- Lightbox per immagini CSS -->
    <link  href="codebase/lightbox2-2.11.4/dist/css/lightbox.min.css" rel="stylesheet"/>


    <style>
        html, body {
            width: 100%;
            height: 100%;
            margin: 0;
            padding: 0;
            overflow: hidden;
        }


      /* stili voci principali del menu 
      .menu-text {
        font-size: 14px;
        font-weight: bold;
        display: flex;
        align-items: center;
        gap: 6px;
      }
*/
      /* stili voci secondarie del menu 
      .submenu-text {
        font-size: 12px;
        font-weight: normal;
        display: flex;
        align-items: center;
        gap: 6px;
      }
*/
      /* stile icone del menu 
      .menu-text i, .submenu-text i {
        font-size: 14px;
      }

*/


/* voce principale */
.menu-text {
  color: #003f81ff;      /* colore testo */
  font-weight: 600;    /* evidenziazione */
  font-size: 14px;
}

/* sottovoci */
.submenu-text {
  color: #333;
  font-weight: normal;
  font-size: 14px;
}

/* hover: sfruttiamo lo stato che dhtmlx applica */
.dhx_menu_item_hover .menu-text,
.dhx_menu_item_hover .submenu-text {
  color: white;
}

/* sfondo hover controllato da dhtmlx */
.dhx_menu_item_hover {
  background-color: #07305ca4 !important; 
}




      /* stili pulsanti presenti sulle grid*/
      .grid-btn {
        background: none;
        border: none;
        cursor: pointer;
        font-size: 16px;
        padding: 4px;
      }

      .grid-btn:hover {
        color: #007bff;
      }
    </style>


    <!-- JavaScript Libraries -->

    <script src="codebase/dhtmlx.js"></script>
    <script src="codebase/calendar.translations.js"></script>

    <!-- JS jQuery CDN -->
    <script src="codebase/jquery-3.7.1.js"></script>


    <!-- JS Sweetalert,  e Lightbox per messaggi e immagini -->
    <script src="codebase/lightbox2-2.11.4/dist/js/lightbox.min.js"></script>
    <script src="codebase/sweetalert/sweetalert2.all.min.js"></script>


        <!-- JS Highcharts grafici -->
    <!-- il link seguente è stato rimosso perchè causava conflitti con  highcharts.src.js -->
    <!-- <script src="codebase/Highcharts-11.4.8/code/highcharts.js"></script>-->
    <script src="codebase/Highcharts-11.4.8/code/highcharts.src.js"></script>
    <script src="codebase/Highcharts-11.4.8/code/highcharts-more.src.js"></script>
    <script src="codebase/Highcharts-11.4.8/code/modules/exporting.js"></script>

    <script src="codebase/Highcharts-11.4.8/code/modules/offline-exporting.js"></script>
    <script src="codebase/Highcharts-11.4.8/code/modules/export-data.js"></script>

    <script src="codebase/Highcharts-11.4.8/code/modules/accessibility.src.js"></script>
    <script src="codebase/Highcharts-11.4.8/code/modules/solid-gauge.src.js"></script>
    <script src="codebase/Highcharts-Dashboards-2.3.0/code/datagrid.src.js"></script>
    <script src="codebase/Highcharts-Dashboards-2.3.0/code/dashboards.src.js"></script>
    <script src="codebase/Highcharts-Dashboards-2.3.0/code/modules/layout.src.js"></script>
    

    <script>
 
        // estraggo le impostazioni dal file di config generale
        const CONFIG = <?= json_encode($config) ?>;
        // estraggo il codice la lingua di default dal config
        const DEFAULT_LANG = CONFIG.defaultLanguage || "en";
        // estraggo tutte le traduzioni 
        const TRANSLATIONS = <?= json_encode($translations,  JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) ?>;

        //console.log("[index.php] DEFAULT_LANG: "+ DEFAULT_LANG);
        //console.log("[index.php] TRANSLATIONS: ["+JSON.stringify(TRANSLATIONS)+"]");

        // carico dinamicamente lo script JS corrispondente a dashboardType
        if (CONFIG.dashboardType) {
            const script = document.createElement("script");
            script.src = "js/" + CONFIG.dashboardType + ".js";
            document.head.appendChild(script);
        }
    </script>

 <!--<script src="js/pouring_dashboard.js"></script>-->
 <script src="js/functions.js"></script>




</head>
<body>

    <script>
        document.addEventListener("DOMContentLoaded", function() {
            initLayout();
        });

    </script>



</body>
</html>
