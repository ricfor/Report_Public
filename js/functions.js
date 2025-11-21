//functions.js
// istruzioni ed esempi dhtmlx https://docs.dhtmlx.com/suite5.html
// per editare i json di configurazione tabelle usare https://jsoneditoronline.org/

// ------calendar impostati con formati da config
// ------pagination con impostazione da config
// ------celle con azioni nelle tabelle
// ------ordinamento nelle colonne tabelle
// ------adattare tabella traduzioni
// ------completare titolo con voce principale menu
// ------creare grafico linea
// ------routine per visualizzare immagini 
// ------esportazione dati csv 
// ------editing celle tabelle
// ------problema 0. su grid
// ------importazione dati csv su database
// ------aprire sweetalert con allarmi o altri dati 
// ------creare dashboard iniziale
// ------mettere div corretto con polling e definire altezze corrette
// ------forzare le date a oggi su dashboard
// ------impostare titolo e togliere comandi toolbar con dashboard
// ------sistemare questione big data sulle grid
// ------completare grafico barre con traduzioni, export e coerenza dati
// ------sistemare messaggio allarmi impaginando bene
// ------prevedere messaggio con i dati dettagliati di colata 
// ------vedere se si può creare un unica funzione per il messaggio summary e il  mould info 
// ------debug da parametro, su log files e console con reset dei files quando debug off
// ------migliorare  e velocizzare la query dashboard php
// ------ottimizzare le funzioni in modo da rendere tutto facilmente gestibile e modificabile e debuggabile e intuitivo
// ------importare tabelle query attuali per test funzionamento globale comprese immagini
// ------vedere logica d'uso del filtro per modello , dati/ grafici con selezione modello...  e questione lotti di produzione
// ------visualizzare il messaggio no models nei casi in cui non ci siano modelli e si deve visualizzare il popup modelli
// ------inserire i dati modello nei grafici con selezione modello
// ------definire cosa fare quando si fa apply filter nei grafici con selezione modello


// ======cambio date per test

//UPDATE [report_master].[dbo].[DataRecPouring]
//SET LocalCol = DATEADD(DAY, DATEDIFF(DAY, LocalCol, '2025-09-12'), LocalCol)
//WHERE CONVERT(date, LocalCol) = '2025-08-29';
//SELECT *  //FROM [report_master].[dbo].[DataRecPouring]


// controllare la paginazione che funzioni come dovrebbe
// completare tabella traduzioni con traduzioni mancanti  e vedere se possibile automatizzarle attraverso un comando su menu
// creare grafico torta
// fare un minimo di istruzioni su come gestire  il report



// prendo il percorso di functions.js
const SCRIPT_URL = document.currentScript ? document.currentScript.src : "";
// risalgo di una cartella (elimino /js/functions.js)
const APP_BASE_URL = SCRIPT_URL.substring(0, SCRIPT_URL.lastIndexOf("/js/"));

let layout;
let currentMenuId = null;
const menuParentMap = {};

// array per le voci che richiedono parametri extra
const extraParamMenuIds = [];

// oggetto per le informazioni sul modello selezionato con  openModelsSelection
let selModel= {};


// wrapper logging centralizzato
// esempio uso
//Debug.log("[functions.js] caricamento completato");
//Debug.debug("[functions.js] variabili", { foo: "bar" });
const Debug = {};
["log","warn","error","info","debug","table"].forEach(fn => {
    Debug[fn] = (...args) => {
        if(CONFIG.debugEnabled) console[fn]?.(...args);
    }
});


// Configurazione di Lightbox (per modificare le opzioni predefinite) ----------------
// per le tabelle che prevedono l'apertura di immagini
lightbox.option({
    'resizeDuration': 200, // Tempo di ridimensionamento (in millisecondi)
    'wrapAround': false, // Disabilita la navigazione circolare
    'fadeDuration': 200, // Tempo di dissolvenza (in millisecondi)
    'imageFadeDuration': 200 // Tempo di dissolvenza per le immagini
});
//------------------------------------------------------------------------------------


// funzione di estrazione lingua
function extractLang(translations = {}, lang = "en") { 
    const result = {};
    for (const section in translations) {
        result[section] = {};
        for (const key in translations[section]) {
            let value =
                translations[section][key][lang] ||      // lingua richiesta
                translations[section][key]["en"] ||      // fallback in inglese
                key;                                     // se non c'è proprio nulla

            if (value === ".") { // Se il valore è "." → stringa vuota
                value = "";
            }

            result[section][key] = value;
        }
    }
    return result;
}



// Creo l’oggetto globale T usando la lingua di default
const T = extractLang(TRANSLATIONS, DEFAULT_LANG);

// opzionale: per debugging
Debug.log("[functions.js] T:", T);


//async function initLayout(startDate, endDate) {

async function initLayout() {
    
    const page_title = T?.layout?.['titolo applicazione'] || 'layout > titolo applicazione';
    
    // Layout principale
    layout = new dhtmlXLayoutObject({
				parent: document.body,
				pattern: "1C",
                //skin: "material"
	});

    // Cella superiore (header)
    var mainCell = layout.cells('a');
     // Titolo con formattazione
     /*
    mainCell.setText(
        `<span style="font-size:18px; font-weight:bold; color:#003366;">aaaa ${page_title}</span>`
    );
    */

    mainCell.fixSize(true, true); // larghezza fissa, altezza fissa
    mainCell.attachStatusBar().setText( T?.layout?.['designed by'] || 'layout > designed by' );

    // MENU
    const menuData = await buildMenu(); // qui aspetto il risultato
    Debug.log("[functions.js] menuData: "+ JSON.stringify(menuData) ); 
    menu = new dhtmlXMenuObject();
    menu = layout.attachMenu({
            json: menuData,
            iconset: "awesome"
	});

    currentMenuId = CONFIG.startingPage; // imposto la pagina corrente di default per la prima esecuzione



    // ===== START Azioni dei comandi del menu principale 
    menu.attachEvent("onClick", async function(id){
        Debug.log("Menu click: " +id); 

         stopPolling();

        // 🔹 Se l'id contiene la parola "dashboard"
        if (id.toLowerCase().includes("dashboard")) {
            Debug.log("Dashboard detected, switching id to CONFIG.dashboardType:", CONFIG.dashboardType);
            id = CONFIG.dashboardType;
        }

        if (id === "about") {
            Swal.fire({
                title: 'About',
                html: T['layout']['string history'] ,
                icon: 'info',
                confirmButtonText: 'Ok'
            });
            return; // esco senza cambiare currentMenuId
        }

        if (id === "info" || id === "help") {
            Swal.fire({
                title: 'Help',
                html: T['message']['help_message'],
                icon: 'question',
                confirmButtonText: 'Chiudi'
            });
            return; // esco senza cambiare currentMenuId
        }

        if (id === "table_configurator") {

                const { value: stored_procedure } = await Swal.fire({
                    title: 'Inserisci il nome della stored procedure da usare per creare la configurazione di tabella o grafico',
                    input: 'text',
                    inputPlaceholder: 'Stored Proc ...',
                    showCancelButton: true,
                    inputValidator: (value) => {
                        if(!value || !value.trim()) return 'Il campo non può essere vuoto';
                    }
                });


                if(stored_procedure){ // Se l'utente ha inserito un valore valido

                    try {
                        const res = await fetch("data/table_configurator.php", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ spName: stored_procedure})
                        });
                        const result = await res.json();

                         Debug.log("[functions.js] table_configurator result : "+ JSON.stringify(result) ); 

                        if(result.error){
                            //Swal.fire('Errore', result.script, 'error');
                            Swal.fire('Errore', result.script + '<br>' + result.error[0].message , 'error');
                        } else {
                            Swal.fire({
                                title: 'Config.Tabella: '+ stored_procedure ,
                                html: JSON.stringify(result, null, 2),
                                icon: 'success',
                                width: '80%'   // oppure '900px'
                                });
                        }
                    } catch(e){
                        Swal.fire('Errore', 'Problema esecuzione tables_configurator function', 'error');
                        Debug.error(e);
                    }
                }
            return; // esco senza cambiare currentMenuId
        }






        if (id === "table_creation") {
            Debug.log("[functions.js] table_creation" ); 

            async function creaTabelle() {

                const result = await Swal.fire({
                    title: 'Creazione Tabelle',
                    html: `
                    <input id="dbName" class="swal2-input" placeholder="Nome database">
                    <select id="reportType" class="swal2-select">
                        <option value="" disabled selected>Seleziona il tipo di report</option>
                        <option value="dosage">Dosaggio</option>
                        <option value="pouring">Colata</option>
                        <option value="transport">Trasporto</option>
                    </select>`,
                    focusConfirm: false,
                    showCancelButton: true,
                    confirmButtonText: 'Conferma',
                    cancelButtonText: 'Annulla',
                    preConfirm: () => {
                    const dbName = document.getElementById('dbName').value.trim();
                    const reportType = document.getElementById('reportType').value;

                    if (!dbName) {
                        Swal.showValidationMessage('Inserisci il nome del database');
                        return false;
                    }
                    if (!reportType) {
                        Swal.showValidationMessage('Seleziona il tipo di report');
                        return false;
                    }

                    return { dbName, reportType };
                    }
                });

                if (result.isConfirmed) {
                    //Swal.fire({icon: 'success',title: 'Dati confermati', html: `<b>Database:</b> ${result.value.dbName}<br> <b>Tipo report:</b> ${result.value.reportType}` });
                    const connParams = CONFIG.connParams[CONFIG.dbType];
                    console.log("Database config:", connParams.database);

                    if (result.value.dbName !== connParams.database) {
                        Swal.fire('Errore', 'Il nome del database inserito non coincide con le impostazioni di config.json', 'error');
                        return;
                    }

                    try {
                        const res = await fetch("data/table_creation.php", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ dbName: result.value.dbName, reportType: result.value.reportType })
                        });

                        const result_1 = await res.json();
                        console.log("[functions.js] table_creation result:", result_1);

                        if (result_1.error) {
                            Swal.fire('Errore', result_1.script + '<br>' + result_1.error[0].message, 'error');
                        } else {
                            Swal.fire({
                                title: 'Creazione tabelle sql : ' + result.value.reportType,
                                html: `<pre>${JSON.stringify(result_1, null, 2)}</pre>`,

                                 html: `<pre 
                                        style="font-size: 9px; text-align: left; background-color: #f5f5f5; padding: 10px;">
                                        ${JSON.stringify(result_1, null, 2)}
                                        </pre>`,
                                icon: 'success',
                                width: '80%',
                                showConfirmButton: false,   // 🔹 Nasconde il pulsante OK
                                showCloseButton: true,      // 🔹 Mostra la X in alto a destra
                                allowOutsideClick: true,    // 🔹 Permette di chiudere cliccando fuori (opzionale)
                            });
                        }

                    } catch (e) {
                        Swal.fire('Errore', 'Problema esecuzione tables_creation function', 'error');
                        console.error(e);
                    }
                }// end if (result.isConfirmed)
            }


        // 🔹 QUI: chiama la funzione, altrimenti non parte
            creaTabelle();
            return; // esco senza cambiare currentMenuId
        }






        if (id.toLowerCase().includes("_summary")) { // Controllo se menuId contiene "summary" (case-insensitive)
            Debug.log("Carico contenuto summary per:", id);
            openSubTable(id, getServerDates(), { useToolbarDates: true });
            return; // esco senza cambiare currentMenuId
        }
        
        //===== gestione dei casi speciali in cui per visualizzare i dati relativi alla voce di menu
        //===== è necessario selezionare anche il modello o un parametro aggiuntivo
        //===== l'array viene gestito dalla funzione buildMenu() che legge il parametro requireExtraParam nel file main_menu.json
        if (extraParamMenuIds.includes(id)) {

            Debug.log("Carico contenuto per:", id);
            const baseParams = { procedure: "pouring_models_list", destination: id };
            const serverDates = getServerDates();
            // Unisci gli oggetti usando lo spread operator ...
            // const params = { ...baseParams, ...serverDates };
            // Output esempio: { procedure: "pouring_models_list", destination: "xxx", start: "2025-09-26 00:00", end: "2025-09-27 23:59" }
            Debug.log("Carico contenuto openModelsSelection per:", JSON.stringify({ ...baseParams, ...serverDates }));
            selModel = await openModelsSelection({ ...baseParams, ...serverDates });

            return; // esco senza cambiare currentMenuId
        }



        
        currentMenuId = id;  // con il click sul menu aggiorno la pagina corrente

        // Aggiorno titolo, contenuto e toolbar
        setMainTitle();
        updateToolbarButtonVisibility();

        //if (id === "get_archive_models" || id === "") {
            //loadContent(mainCell, id, [""]);
            // loadContent(mainCell, "sp_GetCustomer", []);  >>  EXEC sp_GetCustomer
            // loadContent(mainCell, "sp_GetCustomer", [null]);  >>  EXEC sp_GetCustomer
            // loadContent(mainCell, "sp_GetCustomer", [""]);  >>  EXEC sp_GetCustomer ''
            // loadContent(mainCell, "sp_GetCustomer", ["ABC"]);  >>  EXEC sp_GetCustomer 'ABC'
        //} else {
            loadContent(mainCell, id, getServerDates());
            //cell.attachURL(url + '?' + query, false);
       // }


    });
    // ===== END Azioni dei comandi del menu principale 



    var toolbar = mainCell.attachToolbar();

    // Oggetto per memorizzare i calendar
    var calendars = {};


      var datePickerFormat = CONFIG.datePickerFormat[DEFAULT_LANG] || CONFIG.datePickerFormat.default;
      var dateServerFormat = CONFIG.dateServerFormat[DEFAULT_LANG] || CONFIG.dateServerFormat.default;
      Debug.log("[functions.js] datePickerFormat: "+ datePickerFormat);
      Debug.log("[functions.js] dateServerFormat: "+ dateServerFormat);




        // Label
        toolbar.addText( "startDate_label", 0, T?.layout ?.["inizio"] || 'layout > inizio');
        toolbar.addInput("startDate", 1, "", 150);
        calendars["startDate"] = new dhtmlXCalendarObject(toolbar.getInput("startDate"));
        calendars["startDate"].loadUserLanguage(DEFAULT_LANG);// Lingua
        calendars["startDate"].setDateFormat(datePickerFormat);// Formato data
       
        toolbar.addText( "endDate_label", 2, T?.layout ?.["fine"] || 'layout > fine');
        toolbar.addInput("endDate", 3, "", 150);
        calendars["endDate"] = new dhtmlXCalendarObject(toolbar.getInput("endDate"));
        calendars["endDate"].loadUserLanguage(DEFAULT_LANG);// Lingua
        calendars["endDate"].setDateFormat(datePickerFormat);// Formato data
        

        // Valore iniziale
        const today = new Date();// Data odierna


        // Leggo orari da CONFIG (con fallback)
        const startTime = (CONFIG.datePickerStartTime || "00:00").split(":");
        const endTime   = (CONFIG.datePickerEndTime   || "23:59").split(":");

        // Creo le date usando ore e minuti configurati
        const startOfDay = new Date(
            today.getFullYear(),
            today.getMonth(),
            today.getDate(),
            parseInt(startTime[0], 10),
            parseInt(startTime[1], 10)
        );

        const endOfDay = new Date(
            today.getFullYear(),
            today.getMonth(),
            today.getDate(),
            parseInt(endTime[0], 10),
            parseInt(endTime[1], 10)
        );

         Debug.log("[functions.js] startOfDay: "+ startOfDay);
        // Debug.log("[functions.js] endOfDay: "+ endOfDay);


        // Imposta solo la data (il calendar non salva ore/minuti)
        calendars["startDate"].setDate(startOfDay);
        calendars["endDate"].setDate(endOfDay);



        // Aggiorna gli input del toolbar
        toolbar.setValue("startDate", calendars["startDate"].getFormatedDate(datePickerFormat));
        toolbar.setValue("endDate", calendars["endDate"].getFormatedDate(datePickerFormat));


        // 🔥 Imposta subito i range sensibili in base ai valori iniziali
        calendars["startDate"].setSensitiveRange(null, endOfDay);
        calendars["endDate"].setSensitiveRange(startOfDay, null);

        // Quando cambia la startDate → aggiorno il range della endDate
        calendars["startDate"].attachEvent("onClick", function(date){
            calendars["endDate"].setSensitiveRange(date, null); 
            toolbar.setValue("startDate", calendars["startDate"].getFormatedDate(datePickerFormat));
        });

        // Quando cambia la endDate → aggiorno il range della startDate
        calendars["endDate"].attachEvent("onClick", function(date){
            calendars["startDate"].setSensitiveRange(null, date); 
            toolbar.setValue("endDate", calendars["endDate"].getFormatedDate(datePickerFormat));
        });

    ///});

        // PULSANTE DI SUBMIT PER LE DATE
        toolbar.addButton("submitBtn",4,`<i class="fa fa-filter"></i> ${T?.layout?.["applica filtro"] || 'layout > applica filtro'}`,"");

        // PULSANTI PER AGGIUNGERE RECORD E PER IMPORTARE CSV
        toolbar.addButton("addnewRecord",null, `<i class="fa fa-plus-circle"></i> ${T?.layout?.["addnewRecord"] || 'layout > addnewRecord'}`, "");

        toolbar.addButton("importCSV",null,`<i class="fa fa-file-csv"></i> ${T?.layout?.["importCSV"] || 'layout > importCSV'}`, "");

        // Spacer
        toolbar.addSpacer("importCSV");

        // PULSANTE PER ESPORTARE CSV 
        toolbar.addButton("exportCSV", null, `<i class="fa fa-file-export"></i> ${T?.layout?.["exportCSV"] || 'layout > exportCSV'}`, "");

        // Check iniziale
        updateToolbarButtonVisibility();



    // Funzione per recuperare le date dei calendars in formato server
    function getServerDates() {
        return {
            start: calendars.startDate.getFormatedDate(dateServerFormat),
            end:   calendars.endDate.getFormatedDate(dateServerFormat)
        };
    }




function formatDate(date, formatStr) {
    const pad = (n) => (n < 10 ? "0" + n : n);

    return formatStr
        .replace("%Y", date.getFullYear())
        .replace("%m", pad(date.getMonth() + 1))
        .replace("%d", pad(date.getDate()))
        .replace("%H", pad(date.getHours()))
        .replace("%i", pad(date.getMinutes()))
        .replace("%s", pad(date.getSeconds()));
}








//async function loadContent(cell, menuId, params) {
window.loadContent = async function (cell, menuId, params) {

  if (menuId && menuId.toLowerCase().includes("chart")) { // Controllo se menuId contiene "chart" (case-insensitive) 
        Debug.log("Carico contenuto chart per:", menuId);

        if (menuId.includes("linechart")) {
            loadLineChart(cell, menuId, params);
        } else {
            loadBarChart(cell, menuId, params);
        }

  } else if (menuId && menuId.toLowerCase().includes("dashboard")) { // Controllo se menuId contiene "dashboard" (case-insensitive)
        Debug.log("Carico contenuto dashboard per:", menuId);
        //Debug.log("DATA FORMATTATA:",formatDate(startOfDay, dateServerFormat));
            let dashboardDates= {
                start: formatDate(startOfDay, dateServerFormat),
                end:   formatDate(endOfDay, dateServerFormat)
            };
        loadDashboardChart(cell, menuId, dashboardDates );

  } else if (menuId && menuId.toLowerCase().includes("get_archive_models")) { // Controllo se menuId contiene "get_archive_models" (case-insensitive)

        Debug.log("Carico contenuto grid per:", menuId);
        loadGrid(cell, menuId, [""]);

  } else {
        Debug.log("Carico contenuto grid per:", menuId);
        loadGrid(cell, menuId, params);

        //cell.attachURL(url + '?' + query, false);
  }
}



    // gestione dei click sui comandi della toolbar ------------------------------
        const toolbarHandlers = {
            submitBtn: async () => {
                const serverDates = getServerDates();
                
                if(currentMenuId){
                    Debug.log("Aggiorno il contenuto per:", currentMenuId);
                    
                    if (extraParamMenuIds.includes(currentMenuId)) {
                        const baseParams = { m_code: selModel.value };   
                        // Unisci gli oggetti usando lo spread operator ...
                        // const params = { ...baseParams, ...serverDates };
                        // Output esempio: { procedure: "pouring_models_list", start: "2025-09-26 00:00", end: "2025-09-27 23:59" }
                        Debug.log("Aggiorno contenuto per "+ currentMenuId +": " + JSON.stringify({ ...baseParams, ...serverDates }));
                        loadContent(mainCell, currentMenuId, { ...baseParams, ...serverDates });
                    }else{
                        loadContent(mainCell, currentMenuId, serverDates);
                    }
                                       
                    setMainTitle();
                }           
                Debug.log("[functions.js] currentMenuId:", currentMenuId);
                Debug.log("[functions.js] Date inviate al server:", serverDates);
            },

            exportCSV: () => exportGridcsv(currentMenuId+'.csv'),
            importCSV: () => importGridcsv(),
            addnewRecord: async () => addGridNewRecord()
        };

        toolbar.attachEvent("onClick", async (id) => {
            if(toolbarHandlers[id]){
                await toolbarHandlers[id]();
            }
        });




        async function addGridNewRecord() {
            const { value: modelCode } = await Swal.fire({
                title: T['message']['model_code_title'],
                input: 'text',
                inputPlaceholder: T['message']['model_code_placeholder'],
                showCancelButton: true,
                inputValidator: value => (!value || !value.trim()) ? T['message']['update_error'] : null
            });

            if(!modelCode) return;

            try {
                const params = { menuid: currentMenuId, values: { ModelCode: modelCode.trim()/*, col2: "val2", col3: 123*/ }, mode: "insert" };
                debugUrlLog(currentMenuId, params, "insert");

                const res = await fetch("data/update_grid.php", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(params)
                });
                const result = await res.json();

                if(result.debug_sql) Debug.debug("[DEBUG SQL]", result.debug_sql);

                if(result.error){
                    Swal.fire('Error', result.error, 'error');
                } else {
                    Swal.fire(T['message']['success'], T['message']['insert_success'], 'success');
                    const currGrid = mainCell.getAttachedObject();
                    if(currGrid){
                        currGrid.clearAll();
                        loadContent(mainCell, currentMenuId, [""]);
                    }
                }
            } catch(e){
                Swal.fire('Errore', 'Error fetch insert', 'error');
                Debug.error(e);
            }
        }


    //--- end gestione click su comandi toolbar-----------------------------------------------------


    // Se vuoi caricare contenuti dinamici
    //loadContent(mainCell, 'pages/mypage.php', {DATA1: startDate, DATA2: endDate});


    // carico il contenuto di default stabilito nel config.json
    loadContent(mainCell, currentMenuId, getServerDates());
    
    // Aggiorno titolo, contenuto e toolbar
    setMainTitle();
    updateToolbarButtonVisibility();

}
//--- END INIT LAYOUT---------------------------------------------------------------------






// funzione per aggiornare la visualizzazione del titolo sul header del layout principale
 window.setMainTitle =function () {

        let CELL = layout.cells('a');
        let TB= CELL.getAttachedToolbar();
        
        const DEFAULT_LANG = CONFIG.defaultLanguage || "en";

        // Recupero il parentId e traduco
        const parentId = menuParentMap[currentMenuId] || "";
        const parentTitle = parentId
            ? (T["menu"][parentId]).toUpperCase()
            : "";

        // Titolo corrente (fallback all'id se manca la traduzione){
        let title =  T?.menu?.[currentMenuId] || `menu > ${currentMenuId}`;
        console.log ("MENU ID FOR TITLE: "+currentMenuId );
        if (currentMenuId.toLowerCase().includes("dashboard")) {
            title = T?.menu?.["dashboard"] || `menu > dashboard`;
        }


     

        // --- Gestione visibilità date ---
        // Regole centralizzate: basta aggiungere qui altre voci
        //const excludeDateMenus = ["alarm", "alarms", "get_archive_models", "dashboard"];
        const excludeDateMenus = [ "get_archive_models", "dashboard"];
        const showDateRange = !excludeDateMenus.some(key => currentMenuId.toLowerCase().includes(key));



        let rangeText = "";
        if (showDateRange) {
            const date_start = TB.getInput("startDate").value;
            const date_end   = TB.getInput("endDate").value;
            //const date_start = calendars.startDate.getFormatedDate(datePickerFormat);
            //const date_end   = calendars.endDate.getFormatedDate(datePickerFormat);
            rangeText = `${date_start} → ${date_end}`;
        }

        // --- Costruisco il titolo finale ---
        const parts = [];
        if (parentTitle) parts.push(parentTitle);
        parts.push(title);
        if (rangeText) parts.push(rangeText);

        const finalTitle = parts.join(" - ");

        CELL.setText(
            `<span style="font-size:16px; font-weight:bold; color:#f2ed88;">${finalTitle}</span>`
        );

        Debug.log("Click su voce:", currentMenuId, " - parent:", parentId, " - title:", finalTitle);
    }
    //---end function setMainTitle() ------------------------------------------------------------------------





    // funzione per gestire la visualizzazione dei controlli sulla toolbar del layout -------------------
  
    window.updateToolbarButtonVisibility = function () {
        const calendarControls = ["startDate_label","startDate", "endDate_label","endDate","submitBtn"]; // <-- qui metti gli ID reali dei tuoi calendar
        let CELL = layout.cells('a');
        let TB= CELL.getAttachedToolbar();
        
        CELL.showToolbar();

        switch (true) {
            case currentMenuId.includes("chart"):
                // Nascondo exportcsv, lascio i calendar
                TB.hideItem("addnewRecord");
                TB.hideItem("importCSV");
                TB.hideItem("exportCSV");
                calendarControls.forEach(ctrl => TB.showItem(ctrl));
                break;

            case currentMenuId.includes("get_archive_models"):
                // Lascio exportcsv visibile, nascondo i calendar
                TB.showItem("addnewRecord");
                TB.showItem("importCSV");
                TB.showItem("exportCSV");
                calendarControls.forEach(ctrl => TB.hideItem(ctrl));
                break;

            case currentMenuId.includes("dashboard"):
                // Lascio exportcsv visibile, nascondo i calendar
                CELL.hideToolbar();
                break;

            default:
                // Mostro tutto
                TB.hideItem("addnewRecord");
                TB.hideItem("importCSV");
                TB.showItem("exportCSV");
                calendarControls.forEach(ctrl => TB.showItem(ctrl));
                break;
        }
    }
    //--- end function updateToolbarButtonVisibility() ----------------------------------------------------------------
    






// funzione per costruire il menu principale usando la configurazione main_menu.json

async function buildMenu() {
    // carico il json della configurazione menu 
    const CFG = CONFIG.menu;
    
    // carico il json del menu 
    const response = await fetch("data/menu/main_menu.json");
    const myMenu = await response.json();

    const finalMenu = [];
    const DEFAULT_LANG = CONFIG.defaultLanguage || "en";

    myMenu.forEach(entry => {
        const id = entry.id;

        menuParentMap[id] = ""; //Aggiungo mapping root che non ha parent

         // i pulsanti menu home, about, info sempre visibili
        if (!["home", "about", "info"].includes(id)) {
            if (CFG[id] === false) {
                return; // salto la voce principale e quindi anche tutte le sue sottovoci
            }
        }

        // testo tradotto (se manca, fallback all'id)
        const text = T?.menu?.[id] || `menu > ${id}`;

        // Se c'è un'icona la aggiungo
        const iconHtml = entry.icon ? `<i class="${entry.icon}"></i> ` : "";

        const newEntry = {
            id: id,
            //text: text,
            text: `<span class="menu-text">${iconHtml}${text}</span>`,
            items: []
        };

        // sottovoci
        if (entry.items && entry.items.length > 0) {
            entry.items.forEach(sub => {
                const subText = T?.menu?.[sub.id] || `menu > ${sub.id}`;
                const subIconHtml = sub.icon ? `<i class="${sub.icon}"></i> ` : "";
                menuParentMap[sub.id] = id; //Aggiungo mapping dei parent delle sotto voci

                // --- se la voce di menu richiede parametri extra, aggiungo l’id all’array globale
                // per gestire correttamente le azioni relative
                if (sub.requireExtraParam === true) {
                    extraParamMenuIds.push(sub.id);
                }

                newEntry.items.push({
                    id: sub.id,
                    //text: subText,
                    text: `<span class="submenu-text">${subIconHtml}${subText}</span>`
                    //img: sub.img || "" // se nel menu c'è un'icona
                });
            });
        }


        finalMenu.push(newEntry);
    });

    return finalMenu;
}

//---end function buildMenu()-----------------------------------------------------------------------------






// funzione per caricare una grid sul layout--------------------------------------

async function loadGrid(cell, menuId, params) {
    //try {
        // 1. carico configurazione grid
        const response = await fetch(`data/grid/${menuId}.json`);
        const g_config = await response.json();

        // 2. creo grid
        cell.detachObject(true); // pulizia
        const grid = cell.attachGrid();
        grid.setHeader(translateGridColumns(menuId, g_config.columns,DEFAULT_LANG).join(","));
        grid.setInitWidths(g_config.widths.join(","));
        grid.setColAlign(g_config.aligns.join(","));
        grid.setColTypes(g_config.types.join(","));
        grid.attachHeader(g_config.headers.join(","));
        grid.setColSorting(g_config.sortings.join(",")); 
        grid.setColumnsVisibility(g_config.hidden.join(",")); 

        grid.init();

        // velocizza il rendering della tabella
        grid.enableSmartRendering(true);
        grid.enableDistributedParsing(true,10,300);


        // Abilita selezione e copia
        //grid.enableBlockSelection(true);  // selezione multipla stile Excel
        //grid.setCSVDelimiter("\t");       // tabulazione per copia/incolla
        //enable auto width mode, set the maximal and minimal allowed width
        //grid.enableAutoWidth(true,300,90);
        //grid.enableAutoWidth(true);

        grid.cfgParam = g_config;   // MEMORIZZO LA CONFIGURAZIONE JSON NELLA GRID STESSA

        Debug.table(g_config); // espongo la configurazione tabella in console
  
        // cambia stili della grid esempio header: font-weight bold, font-size 13px 
            //grid.setStyle("font-weight:bold;font-size:11px", "font-size:11p;height:22px","", ""); // imposto lo stile del testo nella griglia (header e righe dati)
	
            grid.setStyle(
            "font-weight:bold; font-size:13px;",  // stile header
            "",                                    // stile righe normali
            "",                                    // stile riga selezionata
            ""                                     // stile riga alternata
            );





        //START sezione per la creazione della pagination-------------------------
			var gridFooter=new Array();
			gridFooter[0]="<div id='pagingbox' style='width:100%; height:100%;'></div>"
			for (var i=1; i< g_config.columns.length; i++){
					gridFooter[i]="#cspan"
			}
                  

            grid.attachFooter(gridFooter,['height:45px;text-align:left;background:transparent;border-color:white;padding:0px;']);

            //enable/disable , rows per page, page selectors, paging controls container, enable/disable addit. info, paging state container
	        grid.enablePaging(true,CONFIG.recordPerPage,CONFIG.pageSelectors,"pagingbox",true,"recInfoArea");
            grid.setPagingSkin("bricks");

			grid.i18n.paging={
				  results:T['layout']['results'],
				  records:T['layout']['records'],
				  to:T['layout']['to'],
				  page:T['layout']['page'],
				  perpage:T['layout']['perpage'],
				  first:T['layout']['first'],
				  previous:T['layout']['previous'],
				  found:T['layout']['found'],
				  next:T['layout']['next'],
				  last:T['layout']['last'],
				  of:T['layout']['of'],
				  notfound:T['layout']['notfound']
			}
                  
		//END sezione per la creazione della pagination---------------------------

        // Log del URL fetch per debug
        debugUrlLog(menuId, params,"");
        
        // 3. recupero dati dall'API PHP
        const res = await fetch("data/get_data.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ spName: menuId, params:params })
        });

        const dbData = await res.json();

        // Log debug SQL e URL restituiti dal backend
        if (dbData.debug_sql) {
            Debug.debug("[DEBUG SQL]", dbData.debug_sql);
        }
        
        Debug.log("[loadGrid] dbData:", dbData); // 🔹 qui vedi i dati o errori

        // 🔹 Se non ci sono righe -> messaggio e uscita
        if (!dbData.rows || dbData.rows.length === 0) {
            await Swal.fire({
                title: '',
                text: T['message']['no record'], // oppure un messaggio a tua scelta
                icon: "warning",
                confirmButtonText: "Ok"
            });
            return; // esco dalla funzione senza aprire la select
        }


        // 4. carico dati nella grid
        grid.parse(dbData, "json");
        //grid.parse(dbData[0], "json");


        //START eventi ed attribuzione del modo per attivare l'editing di una riga   ---------------------
			//grid.enableEditEvents(true, true, true, true);  //click - {true|false},  dblclick - {true|false} , F2Key - {true|false} 
			//grid.attachEvent("onRowSelect", doOnRowSelect);  // azione di selezione di una riga
			grid.attachEvent("onEditCell", doOnEditCell);  // azione di editing di una riga
			//grid.attachEvent('onRowDblClicked', doOnRowDblClicked);
			//grid.attachEvent("onFilterStart", doOnCustomFilter);
            //grid.attachEvent("onSubGridCreated", doOnSubGridCreated);
            //grid.attachEvent("onSubRowOpen", doOnSubRowOpen);
            //grid.attachEvent("onPageChanged", onPageChanged);
		//END eventi ed attribuzione del modo per attivare l'editing di una riga   -----------------------
        // Applica a tutta la grid



    //} catch (err) {
       // Debug.error("[functions.js] Errore caricamento grid: ", err);
        //cell.attachHTMLString("<div style='color:red;padding:10px'>Errore caricamento grid</div>");
    //}
}

// end  function loadGrid() ---------------------------------------------------------------------------





// funzione per gestire le traduzioni degli header di ogni colonna delle grid ------------------

function translateGridColumns(menuId, colIds, lang = "it") {
    // verifica che esista una traduzione per questa SP
    const spTrans = TRANSLATIONS[menuId];
    if (!spTrans) return colIds; // se non c'è traduzione, ritorna colId originali

    // costruisce array con traduzioni se disponibili
    return colIds.map(col => {
        if (spTrans[col] && spTrans[col][lang]) return spTrans[col][lang];
        return col; // fallback se non c'è traduzione
    });
}
//--- end  function translateGridColumns()------------------------------------------------------






// funzioni per gestire le azioni legate alle celle delle grid  ------------------
    const gridHandlers = {
        // 🔹 casi semplici inline
        fn_open: params => Swal.fire({
            toast: true,
            position:'center',
            icon: 'info',
            title: "Apro un messaggio relativo a ID " + params.rowId,
            showConfirmButton: false,
            timer: 2000
        }),


        fn_info: (params, options = {}) => {
            const { procedure, ...rest_params } = params; // viene tolto il parametro procedure e passo i restanti parametri su rest_params
            return openSubTable(
                params.procedure,  // primo parametro (sempre il nome della  stored proc)
                rest_params,  // secondo parametro (sempre composto dai parametri da inviare alla stored proc)
                options  // terzo parametro (le eventuali opzioni)   esempio { showRecordId: true, recordid: params.silos, skipEmptyRows: true }
            );
         },


        fn_info_grid: (params, options = {}) => {
            const { procedure, ...rest_params } = params; // viene tolto il parametro procedure e passo i restanti parametri su rest_params
            return openSubGrid(
                params.procedure,  // primo parametro (sempre il nome della  stored proc)
                rest_params,  // secondo parametro (sempre composto dai parametri da inviare alla stored proc)
                options  // terzo parametro (le eventuali opzioni)   esempio { showRecordId: true, recordid: params.silos, skipEmptyRows: true }
            );
         },

        fn_delete: params => handleFnDelete(params),
        fn_image: params => handleFnImage(params),

        // 🔹 casi complessi spostati fuori
        fn_models_list: openModelsSelection,
        fn_alarms: openAlarmList
    };


    function handleGridFn({ fnName, params = {} , options = {}}) {
        try {
            Debug.warn("handleGridFn:", fnName, JSON.stringify(params), JSON.stringify(options));
            if (gridHandlers[fnName]) {
                return gridHandlers[fnName](params, options);
            }
            Debug.warn("Azione non gestita:", fnName, JSON.stringify(params));
        } catch (err) {
            Debug.error("[functions.js] Errore handleGridFn: ", err);
        }
    }



    // 🔹 fn_delete
    function handleFnDelete(params) {
        Swal.fire({
            title: T['message']['confirm'],
            text: T['message']['confirm_ask'] + params.rowId + "?",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: T['message']['yes'],
            cancelButtonText: T['message']['no']
        }).then(async (result) => {
            if (result.isConfirmed) {
                let P = {  
                    menuid: params.menuid,
                    id: params.rowId,
                    field_id: params.field,
                    mode: "delete"
                };
                debugUrlLog(currentMenuId, P, "delete");

                try {
                    const res = await fetch("data/update_grid.php", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(P)
                    });
                    const result = await res.json();

                    if (result.debug_sql) {
                        Debug.debug("[DEBUG SQL]", result.debug_sql);
                    }

                    if (result.error) {
                        Swal.fire('Error DELETE', result.error, 'error');
                    } else {
                        Swal.fire({
                            toast: true,
                            position: 'center',
                            icon: 'success',
                            title: T['message']['record_deleted'],
                            showConfirmButton: false,
                            timer: 1500
                        });

                        let currGrid = layout.cells('a').getAttachedObject();
                        if (currGrid) {
                            currGrid.clearAll();
                            loadContent(layout.cells('a'), currentMenuId, [""]);
                        }
                    }
                } catch (err) {
                    Debug.error("[fn_delete] Errore fetch delete:", err);
                    Swal.fire('Error', 'Problema di rete durante DELETE', 'error');
                }
            }
        });
    }



    // 🔹 fn_image
    async function handleFnImage(params) {
        //const subpath = params.rowId.substring(0, 6);
        const imageUrl = `${params.subpath}/${params.rowId}.jpg`;

        Debug.debug("[DEBUG URL] " + APP_BASE_URL + "/" + imageUrl);

        // ✅ Controllo opzionale esistenza immagine
        try {
            const exists = await fetch(imageUrl, { method: "HEAD" }).then(res => res.ok);
            if (!exists) {
                Swal.fire('Error', 'Not found image ' + imageUrl, 'error');
                return;
            }
        } catch (e) {
            Debug.error("Errore controllo immagine:", e);
        }

        const a = document.createElement("a");
        a.href = imageUrl;
        a.setAttribute("data-lightbox", "grid-images"); // gruppo immagini
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }
// END funzioni per gestire le azioni legate alle celle delle grid  ------------------








    async function doOnEditCell(stage, rId, cInd, nValue, oValue) {
            
            let currGrid = layout.cells('a').getAttachedObject();

            if(stage === 2 && nValue !== oValue) { // editing terminato
                CFG =currGrid.cfgParam;
                //Debug.table(CFG);
                const columnName =CFG.columns[cInd]

                // 🔹 Recupero id dalla seconda colonna della stessa riga
                const rowIdValue = currGrid.cells(rId, 1).getValue();

                // 🔹 Costruzione URL simulato per debug
                let params = {  field_id: "modelid",      // chiave primaria
                                id: rowIdValue,             // ID record
                                field: columnName,   // colonna modificata
                                value: nValue,       // nuovo valore
                                mode: "update"
                            };
                debugUrlLog(currentMenuId, params,"update");


                try {
                    const updateRes = await fetch("data/update_grid.php", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            menuid: currentMenuId,   // nome della stored procedure da cui ricavare la tabella SQL Server
                            field_id: "modelid",      // chiave primaria
                            id: rowIdValue,             // ID record
                            field: columnName,   // colonna modificata
                            value: nValue,       // nuovo valore
                            mode: "update"
                        })
                    });

                    const result = await updateRes.json();
                    // Log debug SQL e URL restituiti dal backend
                    if (result.debug_sql) {
                        Debug.debug("[DEBUG SQL]", result.debug_sql);
                    }
                    if(result.error) {
                        Swal.fire('Error UPDATE', result.error + ' not compatible value', 'error');
                        currGrid.cells(rId, cInd).setValue(oValue); // rollback
                    } else {
                        Debug.log("Cella aggiornata con successo", result);
                    }
                } catch(e) {
                    Debug.error("Errore fetch update:", e);
                    currGrid.cells(rId, cInd).setValue(oValue); // rollback
                }
            }
            return true;
    }







async function openAlarmList(par,options = {}) {
    //let alarmTags = ';PLC_LS.DB54_2.4;PLC_LS.DB4_1.5';
     Debug.log ('alarmIDs: '+par.tags);
     Debug.log (JSON.stringify(par));
     Debug.log (JSON.stringify(options));


    let alarmIDs = (par.tags || "").trim();

    let content = '';

    // Step 1: Estrai codici allarme
    let alarmTags = alarmIDs.split(';').filter(id => id.trim() !== "").join(',');

    Debug.log ('alarmTags: '+alarmTags);
    let menuId= par.procedure;
    let params = {
        "start": "",
        "end": "",
        "tags": alarmTags
    };



    try {
        // Step 2: Recupero dati via AJAX 
        debugUrlLog(menuId, params,"");

        const response = await fetch(`data/grid/${menuId}.json`); // ottengo i campi da visualizzare dal json di configurazione tabella
        const g_config = await response.json();
        const columns =g_config.columns;
        //console.log(JSON.stringify(g_config));
        //console.log(JSON.stringify(g_config.columns));

        const res = await fetch("data/get_data.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ spName: menuId, params: params })
        });
        if (!res.ok) throw new Error("Errore nel recupero dei dati");

        const result = await res.json(); 
        // Log debug SQL e URL restituiti dal backend
        if (result.debug_sql) {
            Debug.debug("[DEBUG SQL]", result.debug_sql);
        }

        // Step 3: Costruzione contenuto
        Debug.log("Result:", result);

        if (result && result.rows && result.rows.length > 0) {
            let outputTable = `
                <div style="max-height:600px; overflow-y:auto;">
                    <table style="width:95%; border-collapse:collapse; font-size:12px; border:1px solid #ccc;">`;

            // Aggiungi header se showHeaders è true
            if (options.showHeaders) {
                outputTable += `<thead><tr>`;
                columns.forEach(function(columnName) {
                    outputTable += `<th style="padding:5px; border:1px solid #ccc; text-align:left; background-color:#f5f5f5; font-weight:bold;">${T[menuId][columnName]}</th>`;
                });
                outputTable += `</tr></thead>`;
            }
            
            outputTable += `<tbody>`;

            result.rows.forEach(function(row) {
                const item = row.data; // array ordinato secondo config JSON della stored procedure
                outputTable += `<tr>`;
                // Itera su tutte le colonne definite config JSON della stored procedure
                columns.forEach(function(column, index) {
                    outputTable += `<td style="padding:3px; border:1px solid #ccc; text-align:left;">${item[index] || ''}</td>`;
                });
                outputTable += `</tr>`;
            });

            outputTable += `</tbody> </table></div>`;
            content = outputTable;
        } else {
            content = '<p>' + T['message']['no_alarm_list'] + '</p>';
        }



        // Step 4: Mostro con SweetAlert
        Swal.fire({
            title: T['message']['active_alarm_list'],
            html: content,
            width: "800px",
            //confirmButtonText: T['message']['close']
            showConfirmButton: false,
            showCloseButton: true,
        });

    } catch (error) {
        Debug.error("Errore nel recupero allarmi:", error);
        Swal.fire({
            title: T['message']['active_alarm_list'],
            html: '<p>' + T['message']['error_alarm_list'] + '</p>',
            icon: 'error',
            confirmButtonText: T['message']['close']
        });
    }
}

    



async function openModelsSelection(par) {

    // Step 1: Estrai i paramerti
    Debug.log ('Procedure: '+ par.procedure);
    let menuDestination= par.destination;
    let menuId= par.procedure;
    let params = {
        "start": par.start, "end": par.end
    };

    try {
        // Step 2: Recupero dati via AJAX 
        debugUrlLog(menuId, params,"");

        const res = await fetch("data/get_data.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ spName: menuId, params: params })
        });
        if (!res.ok) throw new Error("Errore nel recupero dei dati");

        const result = await res.json();  
        // Log debug SQL e URL restituiti dal backend
        if (result.debug_sql) {
            Debug.debug("[DEBUG SQL]", result.debug_sql);
        }

        // Step 3: Costruzione contenuto
        Debug.log("Result:", result);


        // 🔹 Se non ci sono righe -> messaggio e uscita
        if (!result.rows || result.rows.length === 0) {
            await Swal.fire({
                title: '',
                text: T['message']['no record'], // oppure un messaggio a tua scelta
                icon: "warning",
                confirmButtonText: "Ok"
            });
            return; // esco dalla funzione senza aprire la select
        }

        // 2. Costruisco le option
        let optionsHtml = '<option value="">-- '+ T['message']['select']+' --</option>';
        result.rows.forEach(row => {         
            optionsHtml += `<option value="${row.data[0]}">${row.data[1]}</option>`;// supponiamo che la prima colonna sia ID e la seconda Descrizione
        });


    // 3. SweetAlert con select
        const { value: selected } = await Swal.fire({
            title: T['message']['select_a_model'],
            html: `
                <select id="selected_model" class="swal2-select" style="width:80%">
                    ${optionsHtml}
                </select>
                `,
            width: "600px",
            focusConfirm: false,
            preConfirm: () => {
                const select = document.getElementById('selected_model');
                const val = select.value;
                if (!val) {
                    Swal.showValidationMessage(T['message']['must_select']);
                    return false;
                }
                // 🔹 Restituisco sia value che text
                return { value: val, text: select.options[select.selectedIndex].text };
            },
            showCancelButton: true,
            confirmButtonText: T['message']['confirm'],
            cancelButtonText: T['message']['close']
        });

        // 4. Se l’utente ha scelto un valore
        if (selected) {
            params = {"m_code": selected.value, "start": par.start, "end": par.end };
            Debug.warn("openModelsSelection > "+ JSON.stringify(params));
            
            // qui inserisco il nome della stored procedure 
            // di cui voglio visualizzare i dati sulla main cell e che servirà ad aggiornare anche i titoli
            //currentMenuId = "get_archive_models";
            //loadContent(layout.cells('a'), currentMenuId, [""]);
            currentMenuId = menuDestination;


            loadContent(layout.cells('a'), currentMenuId, params);

            setMainTitle();
            updateToolbarButtonVisibility();
            // 🔹 Ritorno l’oggetto { value, text }
            return selected;
        }

    } catch (error) {
       Debug.error("Errore nel recupero dati modelli:", error);
    }
}






// Caso info table
// il primo parametro deve essere sempre la stored_proc, gli altri devono essere in sequenza quelli necessari alla stored proc
// openSubTable(storedproc, { mouldid: mouldid, pouringid: pouringid, mode: mode }, { showRecorddId: true, skipEmptyRows: true });

// Caso summary table
// openSubTable(storedproc, { start: datestart, end: dateend } , { useToolbarDates: true });

async function openSubTable(menuId, params, options = {}) {
    let content = '';

    try {
        // Log per debug
        debugUrlLog(menuId, params,"");

        const response = await fetch(`data/grid/${menuId}.json`); // ottengo i campi da visualizzare dal json di configurazione tabella
        const g_config = await response.json();
        const columns =g_config.columns;
        //console.log(JSON.stringify(g_config));
        console.log(JSON.stringify(g_config.columns));

        // Range date opzionale (solo se richiesto)
        let rangeText = "";
        if (options.useToolbarDates) {
            let TB = layout.cells('a').getAttachedToolbar();
            const date_start = TB.getInput("startDate").value;
            const date_end   = TB.getInput("endDate").value;
            rangeText = `${date_start} → ${date_end}`;
        }

        // Recupero dati via AJAX
        const res = await fetch("data/get_data.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ spName: menuId, params: params })
        });
        if (!res.ok) throw new Error("Errore nel recupero dei dati");

        const result = await res.json();
        // Log debug SQL e URL restituiti dal backend
        if (result.debug_sql) {
            Debug.debug("[DEBUG SQL]", result.debug_sql);
        }  
        Debug.log("Result:", result);

        // Costruzione tabella
        if (result && result.rows && result.rows.length > 0) {
            let outputTable = `
                <div style="max-height:400px; overflow-y:auto;">
                    <table style="width:95%; border-collapse:collapse; font-size:14px; border:1px solid #ccc;">`

            // Aggiungi header se showHeaders è true
            if (options.showHeaders) {
                outputTable += `<thead><tr>`;
                columns.forEach(function(columnName) {
                    outputTable += `<th style="padding:8px; border:1px solid #ccc; text-align:left; background-color:#f5f5f5; font-weight:bold;">${T[menuId][columnName]}</th>`;
                });
                outputTable += `</tr></thead>`;
            }
            
            outputTable += `<tbody>`;
            //---------------------------------------------

            result.rows.forEach(function(row) {
                const item = row.data; // array ordinato secondo config JSON della stored procedure
                outputTable += `<tr>`;
                // Itera su tutte le colonne definite config JSON della stored procedure
                columns.forEach(function(column, index) {
                    if (column =='field_name'){
                        outputTable += `<td style="padding:3px; border:1px solid #ccc; text-align:left;">${T[menuId][item[index]] || item[index]}</td>`;
                    }else{
                        outputTable += `<td style="padding:3px; border:1px solid #ccc; text-align:left;">${item[index] || ''}</td>`;
                    }
                });
                outputTable += `</tr>`;
            });


            outputTable += `</tbody> </table></div>`;
            content = outputTable;
        } else {
            content = `<p>${T['message']['no record']}</p>`;
        }

        // Costruzione titolo personalizzato
        let titleHtml = `<span style="font-size:22px;">${T['menu'][menuId] || menuId}</span>`;
        if (options.showRecordId && options.recordid) {
            titleHtml += ` <span style="font-size:18px; font-weight:normal;">(id: ${options.recordid})</span>`;
        }
        if (rangeText) {
            titleHtml += `<br><span style="font-size:18px; font-weight:normal;">(${rangeText})</span>`;
        }


        // Mostro SweetAlert
        Swal.fire({
            title: titleHtml,
            html: content,
            width: "500px",
            //confirmButtonText: T['message']['close']
            showConfirmButton: false,
            showCloseButton: true,
        });

    } catch (error) {
        Debug.error("Errore in openSubTable:", error);
        Swal.fire({
            title: T['menu'][menuId],
            html: '<p>Errore nel recupero dati</p>',
            icon: 'error',
            confirmButtonText: T['message']['close']
        });
    }
}






async function openSubGrid(menuId, params, options = {}) {
    try {
        // Log per debug
        debugUrlLog(menuId, params, "");

        // Range date opzionale (solo se richiesto)
        let rangeText = "";
        if (options.useToolbarDates) {
            let TB = layout.cells('a').getAttachedToolbar();
            const date_start = TB.getInput("startDate").value;
            const date_end = TB.getInput("endDate").value;
            rangeText = `${date_start} → ${date_end}`;
        }

        // Costruzione titolo personalizzato
        let titleHtml = `<span style="font-size:22px;">${T['menu'][menuId] || menuId}</span>`;
        if (options.showRecordId && options.recordid) {
            titleHtml += ` <span style="font-size:18px; font-weight:normal;">(id: ${options.recordid})</span>`;
        }
        if (rangeText) {
            titleHtml += `<br><span style="font-size:18px; font-weight:normal;">(${rangeText})</span>`;
        }

        // Creo un container temporaneo per la grid
        const gridContainerId = 'subgrid_' + Date.now();
        const gridHtml = `
            <div id="${gridContainerId}" style="width:100%; height:400px; overflow:hidden;"></div>
            <div id="${gridContainerId}_paging" style="width:100%; height:45px; margin-top:10px;"></div>
        `;

        // Mostro SweetAlert con il container vuoto
        const swalResult = await Swal.fire({
            title: titleHtml,
            html: gridHtml,
            width: options.width || "80%",
            heightAuto: false,
            showConfirmButton: false,
            showCloseButton: true,
            didOpen: () => {
                // Creo una cella dhtmlx fittizia per contenere la grid
                const container = document.getElementById(gridContainerId);
                const fakeCell = {
                    _obj: null,
                    attachGrid: function() {
                        this._obj = new dhtmlXGridObject(container);
                        return this._obj;
                    },
                    detachObject: function(destroy) {
                        if (this._obj && destroy) {
                            this._obj.destructor();
                            this._obj = null;
                        }
                    },
                    attachHTMLString: function(html) {
                        container.innerHTML = html;
                    }
                };

                // Carico la grid nella cella fittizia
                loadGrid(fakeCell, menuId, params)
                    .then(() => {
                        // Opzionale: aggiungi stili aggiuntivi alla grid
                        const grid = fakeCell._obj;
                        if (grid) {
                            // Personalizzazioni aggiuntive per il popup
                            grid.setSizes();
                            
                            // Se ci sono opzioni specifiche per la grid nel popup
                            if (options.gridOptions) {
                                Object.keys(options.gridOptions).forEach(key => {
                                    if (typeof grid[key] === 'function') {
                                        grid[key](options.gridOptions[key]);
                                    }
                                });
                            }
                        }
                    })
                    .catch(error => {
                        Debug.error("Errore nel caricamento della grid:", error);
                        container.innerHTML = `<div style="color:red; padding:10px;">Error on openSubGrid data loading</div>`;
                    });
            },
            willClose: () => {
                // Pulizia: distruggo la grid quando il popup viene chiuso
                const container = document.getElementById(gridContainerId);
                if (container && container.grid) {
                    container.grid.destructor();
                }
            }
        });

    } catch (error) {
        Debug.error("Error  openSubGrid:", error);
        Swal.fire({
            title: T['menu'][menuId],
            html: '<p>Error on openSubGrid opening</p>',
            icon: 'error',
            confirmButtonText: T['message']['close']
        });
    }
}









async function exportGridcsv(filename) {
    
    let currGrid = layout.cells('a').getAttachedObject();

    // 1. carico config
    const response = await fetch(`data/grid/${currentMenuId}.json`);
    const g_config = await response.json();

    // 2. seleziono indici senza colonne "fn_"
   let selectedCols = g_config.columns
            .map((col, i) => ({ col, i }))
            .filter(c => !c.col.toLowerCase().startsWith("fn_") && !c.col.toLowerCase().startsWith("action_"))
            .map(c => c.i);

    // 3. costruisco il CSV
    let csv = [];

    // header
    let headers = selectedCols.map(c => currGrid.getColumnLabel(c));
    csv.push(headers.join(CONFIG.csvDelimiter));

    // righe
    let allIds = currGrid.getAllRowIds().split(",");
    allIds.forEach(rId => {
        let row = selectedCols.map(c => currGrid.cells(rId, c).getValue());
        csv.push(row.join(CONFIG.csvDelimiter));
    });

    // 4. download
    let blob = new Blob([csv.join("\n")], { type: "text/csv;charset=utf-8;" });
    let link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", filename || "export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}




async function importGridcsv() {

            let form = document.createElement("form");
            form.enctype = "multipart/form-data";

            let input = document.createElement("input");
            input.type = "file";
            input.accept = ".csv";
            input.name = "csvfile";

            let hidden = document.createElement("input");
            hidden.type = "hidden";
            hidden.name = "menuid";
            hidden.value = currentMenuId; // passa l'id della tabella corrente

            form.appendChild(input);
            form.appendChild(hidden);

            input.click();

            input.onchange = function () {
                let formData = new FormData(form);

                fetch("data/import_csv.php", {
                    method: "POST",
                    body: formData
                })
                .then(r => r.json())
                .then(result => {
                    if (result.success) {
                        Swal.fire({toast: true,position: 'center',icon: 'success',
                                title: T['message']['import_success'],
                                showConfirmButton: false,timer: 1500
                            });
                        loadContent(layout.cells('a'), currentMenuId, [""]);                 
                    } else {
                        Swal.fire('Error CSV import', result.error , 'error');
                    }
                });
            };
}







// Funzione helper per costruire la query string dai parametri
function buildUrlWithParams(baseUrl, spName, params) {
    let query = `spName=${encodeURIComponent(spName)}`;
    for (const key in params) {
        if (params.hasOwnProperty(key)) {
            query += `&params[${encodeURIComponent(key)}]=${encodeURIComponent(params[key])}`;
        }
    }
    return `${baseUrl}?${query}`;
}
















async function loadLineChart(cell, menuId, params) {
  cell.attachHTMLString('<div id="ChartContainer"></div>');

  let TR = TRANSLATIONS[menuId] || {};
  Debug.log('[functions.js] loadLineChart menuId:', menuId);

  try {
    // 1. Configurazione grafico
    const response = await fetch(`data/chart/${menuId}.json`);
    if (!response.ok) throw new Error("Impossibile caricare configurazione grafico");
    const c_config = await response.json();
    const { columns, min, max, ltype, ltwidth, dashStyle, color, yAxis } = c_config;

    // 2. Recupero dati
    debugUrlLog(menuId, params,"");

    const res = await fetch("data/get_data.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spName: menuId, params:params })
    });
    if (!res.ok) throw new Error("Errore nel recupero dei dati");
    const dbData = await res.json();
    
    // Log debug SQL e URL restituiti dal backend
    if (dbData.debug_sql) {
        Debug.debug("[DEBUG SQL]", dbData.debug_sql);
    }

    // Se non ci sono dati mostro notifica e interrompo
    if (!dbData.rows || dbData.rows.length === 0) {
     
        Swal.fire({
            icon: 'warning',
            title: '',
            text: T['message']['no record'],
            confirmButtonText: 'Ok'
        });

        return;
    }


    // 3. Trasformazione dati
    let ChartData = {};
    /*columns.forEach((col, idx) => {
      if (idx > 0) {
        ChartData[col] = dbData.rows.map(r => [
          parseInt(r.data[0]),            // timestamp
          parseFloat(r.data[idx]) || 0    // valore
        ]);
      }
    });*/

    columns.forEach((col, idx) => {
    if (idx > 0) {
        ChartData[col] = dbData.rows.map((r, i) => [
        i + 1,                             // X → da 1 in avanti
        parseFloat(r.data[idx]) || 0       // valore Y
        ]);
    }
    });

    // 4. Configurazione Highcharts

    let chartTitle = T[menuId]['Chart Title'];

    // 🔹 Se il menu richiede extraparametri, modifico il titolo
    if (extraParamMenuIds.includes(menuId)) {
        chartTitle += " ( mod: "+ selModel.value + " - " + selModel.text + ") "; 
    }

    //============   CONFIGURAZIONE GRAFICO ===============================
    let cfg = {
      chart: { zoomType: 'xy', height: '40%' },
      title: { text: chartTitle },
      credits: { enabled: false },
      exporting: {
        enabled: true,
        buttons: {
          contextButton: {
            menuItems: ["viewFullscreen", "printChart", "separator", "downloadJPEG", "downloadPDF", "separator", "downloadCSV", "viewData"]
          }
        },
        filename: T[menuId]['Chart Title']
      },
      legend: {
        layout: 'vertical',
        align: 'left',
        x: 80,
        verticalAlign: 'top',
        y: 20,
        floating: true,
        backgroundColor: '#FFFFFF'
      },
      xAxis: {
            type: c_config['chart_type'] || 'linear',
            title: { text: T[menuId]['Label X'], style: { color: '#0066CC' } },
            min: 1,                 // l’asse parte da 1
            tickInterval: 1,        // tick solo su numeri interi
            allowDecimals: false,   // nessun decimale
      },
      yAxis: [],
      series: []
    };
    //=========================================================================

    // 5. Popolo assi e serie
    columns.forEach((col, idx) => {
      if (idx > 0) {
        cfg.yAxis.push({
          id: yAxis[idx],
          title: { text: T[menuId][`Label Y_${idx}`], style: { color: color[idx] } },
          min: min[idx] !== null ? Number(min[idx]) : null,
          max: max[idx] !== null ? Number(max[idx]) : null,
          opposite: idx > 1
        });

        cfg.series.push({
          name: T[menuId][col],
          data: ChartData[col],
          type: ltype[idx],
          lineWidth: ltwidth[idx],
          color: color[idx],
          dashStyle: dashStyle[idx],
          yAxis: yAxis[idx],
          tooltip: { valueSuffix: " " + (T[menuId][`UM_${idx}`]) },
          marker: { enabled: false }
        });
      }
    });

    Highcharts.chart("ChartContainer", cfg);

  } catch (err) {
    Debug.error("[functions.js] Errore loadLineChart:", err);
  }
}



  




async function loadBarChart(cell, menuId, params) {
    cell.attachHTMLString('<div id="ChartContainer"></div>');

    let TR = TRANSLATIONS[menuId] || {};
    Debug.log('[functions.js] loadBarChart menuId:', menuId);

    try {
        // 1. Configurazione grafico da file JSON
        const response = await fetch(`data/chart/${menuId}.json`);
        if (!response.ok) throw new Error("Impossibile caricare configurazione grafico");
        const c_config = await response.json();
        const { columns, min, max, ltype, ltwidth, dashStyle, color, yAxis } = c_config;

        // 2. Recupero dati dal backend
        debugUrlLog(menuId, params,"");
        const res = await fetch("data/get_data.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ spName: menuId, params: params })
        });
        if (!res.ok) throw new Error("Errore nel recupero dei dati");
        const dbData = await res.json();
        
        // Log debug SQL e URL restituiti dal backend
        if (dbData.debug_sql) {
            Debug.debug("[DEBUG SQL]", dbData.debug_sql);
        }

        Debug.log("[loadBarChart] dbData:", dbData);

        if (!dbData.rows || dbData.rows.length === 0) {
            Swal.fire({
                icon: 'warning',
                title: '',
                text: T['message']['no record'],
                confirmButtonText: 'Ok'
            });
            return;
        }

        // 3. Estraggo categorie (prima colonna)
        const categories = dbData.rows.map(row => row.data[0]);

        // 4. Creo le serie dinamicamente con unità di misura
        let series = [];
        for (let i = 1; i < columns.length; i++) {
            let serieData = dbData.rows.map(row => parseFloat(row.data[i]));
            let unitKey = `UM_${i}`;
            let unit = T[menuId][unitKey];
            series.push({
                name: T[menuId][columns[i]],// columns[i]=nome della colonna del json di configurazione del grafico
                data: serieData, // dato letto dal database
                customUnit: unit // salvo l’unità qui
            });
        }



        // 4. Configurazione Highcharts
        let chartTitle = T[menuId]['Chart Title'];
        // 🔹 Se il menu richiede extraparametri, modifico il titolo
        if (extraParamMenuIds.includes(menuId)) {
            chartTitle += " ( mod: "+ selModel.value + " - " + selModel.text + ") "; 
        }

        let cfg = { 
            chart: { type: 'column',height: '40%' },   // colonne verticali
            title: { text: chartTitle },
            credits: { enabled: false },
            exporting: {
                enabled: true,
                buttons: {
                    contextButton: {
                        menuItems: [
                            "viewFullscreen", "printChart", "separator",
                            "downloadJPEG", "downloadPDF", "separator",
                            "downloadCSV", "viewData"
                        ]
                    }
                },
                filename: T[menuId]['Chart Title']
            },
            // niente legenda
            legend: { enabled: false },

            xAxis: {
                title: { text: T[menuId]['Label X'] },
                categories: categories,   // categorie sull’asse X
                crosshair: true
            },
            yAxis: {
                min: 0,
                title: { text: T[menuId]['Label Y'] }
            },

            tooltip: {
                formatter: function () {
                    let unit = this.series.options.customUnit || "";
                    return `<b>${this.x}</b><br/>${this.series.name}: ${this.y} ${unit}`;
                }
            },

            plotOptions: {
                column: {
                    dataLabels: {
                        enabled: true,
                        formatter: function () {
                            let unit = this.series.options.customUnit || "";
                            return this.y + (unit ? " " + unit : "");
                        }
                    }
                }
            },

            series: series   // <-- qui le serie dinamiche
        };

        Highcharts.chart("ChartContainer", cfg);

    } catch (err) {
        Debug.error("[functions.js] Errore loadBarChart:", err);
    }
}



function debugLog(...args) {
    const e = new Error();
    const stack = e.stack.split("\n");

    // riga dello stack con il chiamante (dipende dal browser, spesso la [2])
    const callerLine = stack[2].trim();

    // estraggo solo file e riga
    const match = callerLine.match(/at\s+(.*)/);
    const location = match ? match[1] : callerLine;

    console.log("[DEBUG]", ...args, "↦", location);
}

function debugWarn(...args) {
    const e = new Error();
    const stack = e.stack.split("\n");
    const callerLine = stack[2].trim();
    const match = callerLine.match(/at\s+(.*)/);
    const location = match ? match[1] : callerLine;

    console.warn("[WARN]", ...args, "↦", location);
}






// funzione di debug
function debugUrlLog(menuId, params, mode) {
    var baseUrl ="";
    if (mode=="" || mode=="select") {
        baseUrl = APP_BASE_URL + "/data/get_data.php";
    }else {
        baseUrl = APP_BASE_URL + "/data/update_grid.php";
    }


    let debugdUrl = `${baseUrl}?spName=${encodeURIComponent(menuId)}`;
    for (const key in params) {
        if (Object.prototype.hasOwnProperty.call(params, key)) {
            debugdUrl += `&params[${encodeURIComponent(key)}]=${encodeURIComponent(params[key])}`;
        }
    }

    //console.debug("[functions.js][debugUrlLog] ", debugdUrl);
    Debug.debug("[functions.js][debugUrlLog] ", debugdUrl);
    return debugdUrl;
}




