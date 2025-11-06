
let board ;

let enableAutorefreshCheckbox;

let dbDataDashboard

const dashboardDataURL="data/get_dosing_alloys_dashboard_data.php";

// Variabile globale per tenere traccia dell'ID dell'intervallo di refresh dati
let pollingIntervalId;

let isPollingActive = false; // Aggiungi questa variabile per tracciare lo stato


    // start opzioni comuni a tutti i grafici ----------------------------------- 
    const dashboards_options = {
        credits: {
            enabled: false
        },
        exporting: {
            enabled: false
        },
        title: {
            text: ''
        },
        legend: {
                enabled: false,
                verticalAlign: 'top'
        },

    };
    // end opzioni comuni a tutti i grafici ----------------------------------- 

    
// DEVO PASSARE SOLO LE DATE PER LA QUERY DI SLELEZIONE
    async function loadDashboardChart(cell, menuId, params) {
        await DrawDashboardChart(cell, menuId, params);

        console.log('Connettori nel dataPool:', board.dataPool.connectors);
        
        // Gestione del click sul checkbox enableAutorefresh

        enableAutorefreshCheckbox.on('change', async (e) => {
            let refreshRate = CONFIG.dashboardRefreshTime_s * 1000;

            if (e.target.checked) {
                console.log('Polling attivato');
                isPollingActive = true;
                await pollData(menuId, params, refreshRate); // ⬅️ Aggiungi await
            } else {
                console.log('Polling disattivato');
                isPollingActive = false;
                await stopPolling(); // ⬅️ Aggiungi await
            }
        });


        
        // MODIFICA: controlla lo stato invece di simulare click

        if (!isPollingActive) {
            isPollingActive = true; // ⬅️ Imposta prima lo stato
            enableAutorefreshCheckbox.prop('checked', true).trigger('change');
        }
    }




// Funzione per fermare il polling
    const stopPolling = async() => {
        // CORREZIONE: rimuovi il controllo su isPollingActive qui
        if (pollingIntervalId) {
            clearInterval(pollingIntervalId);
            pollingIntervalId = null;
            console.log('Polling disattivato');
        }
    };
    



    const pollData = async (menuId, params, interval) => {
        // MODIFICA: ferma eventuali intervalli esistenti
        if (pollingIntervalId) {
            clearInterval(pollingIntervalId);
        }
        
        // MODIFICA: aggiungi controllo all'inizio della funzione
        if (!isPollingActive) return;
        
        pollingIntervalId = setInterval(async () => {
            // MODIFICA: aggiungi controllo anche dentro l'intervallo
            if (!isPollingActive) {
                clearInterval(pollingIntervalId);
                pollingIntervalId = null;
                return;
            }
            
            try {
                const res = await fetch(dashboardDataURL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ spName: menuId, params:params })
                });
                if (!res.ok) throw new Error("Errore nel recupero dei dati");

     
                dbDataDashboard = await res.json();
                console.log('Dati ricevuti dal refresh polling:', dbDataDashboard);

                // MODIFICA: aggiungi controllo prima di aggiornare i connector

                console.log('Active polling:', isPollingActive);
                if (isPollingActive) {

                    const kpi_values_Connector = await board.dataPool.getConnector('kpi_values');
                    kpi_values_Connector.options.data = dbDataDashboard;
                    await kpi_values_Connector.load(); // ⬅️ IMPORTANTE: forza il reload
                    
                    const barchart_values_Connector_1 = await board.dataPool.getConnector('barchart_values_1');
                    barchart_values_Connector_1.options.data = dbDataDashboard;
                    await barchart_values_Connector_1.load(); // ⬅️ IMPORTANTE: forza il reload

                    const barchart_values_Connector_2 = await board.dataPool.getConnector('barchart_values_2');
                    barchart_values_Connector_2.options.data = dbDataDashboard;
                    await barchart_values_Connector_2.load(); // ⬅️ IMPORTANTE: forza il reload

                }

            } catch (error) {
                console.error('Errore durante il refresh polling:', error);
            }
        }, interval);
    };



    // MODIFICA: aggiungi questa funzione per pulire quando si lascia la pagina
    const cleanupOnPageLeave = () => {
        if (pollingIntervalId) {
            clearInterval(pollingIntervalId);
            pollingIntervalId = null;
            isPollingActive = false;
        }
    };

    // Aggiungi questi event listener
    window.addEventListener('beforeunload', cleanupOnPageLeave);
    window.addEventListener('pagehide', cleanupOnPageLeave);








const DrawDashboardChart = async (cell, menuId, params) => {
    console.log('[functions.js] DrawDashboardChart menuId:', menuId);
    let TR = TRANSLATIONS[menuId] || {};

    const dashboardHTML = `
        <div id="dashboard-container">
            <div class="autorefresh-enabling">
                <label for="enableAutorefresh">
                    <input type="checkbox" id="enableAutorefresh" name="enableAutorefresh" />
                    <span>${TR['Enable Auto Refresh'][DEFAULT_LANG]}</span>
                </label>
            </div>
            <div id="chart-container"></div>
        </div>
    `;

    // Inserisco l'HTML nella cella
    cell.attachHTMLString(dashboardHTML);

   


   enableAutorefreshCheckbox = $('#enableAutorefresh'); 
   // 🔹 Costruzione URL simulato per debug
            let simulatedUrl = `../${dashboardDataURL}?spName=${encodeURIComponent(menuId)}`;
            for (const key in params) {
                if (params.hasOwnProperty(key)) {
                    simulatedUrl += `&params[${encodeURIComponent(key)}]=${encodeURIComponent(params[key])}`;
                }
            }
        console.log("[dashboard.js][DrawDashboardChart] URL per debug:", simulatedUrl);




    // 2. Recupero dati
    const res = await fetch(dashboardDataURL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spName: menuId, params:params })
    });
    
    if (!res.ok) throw new Error("Errore nel recupero dei dati");
    
    dbDataDashboard = await res.json();


    console.log('Dati iniziali ricevuti:', dbDataDashboard);



    board = await Dashboards.board('chart-container', {

        // il dataPool, attraverso i connectors serve a recuperare i dati che verranno visualizzati dai components della dashboard
        // è quindi possibile definire più connectors
        dataPool: {
            connectors: [

                {
                    id: 'kpi_values',
                    type: 'JSON',
                    options: {
                        firstRowAsNames: false, // istruzione molto importante
                        data:dbDataDashboard,
                        beforeParse: function (data) {
                            //console.log(data.KPIValues);
                            return data.KPIValues;
                        }
                    }
                },
                {
                    id: 'barchart_values_1',
                    type: 'JSON',
                    options: {
                        firstRowAsNames: false,
                        orientantion: 'columns',
                        columnNames: ['Descrizione',   'Peso Materiale'],
                        data:dbDataDashboard,
                        beforeParse: function (data) {
                            //console.log(data.Production_1);
                            return data.Production_1;
                        }
                    }
                },
                {
                    id: 'barchart_values_2',
                    type: 'JSON',
                    options: {
                        firstRowAsNames: false,
                        orientantion: 'columns',
                        columnNames: ['Descrizione',   'Peso Materiale'],
                        data:dbDataDashboard,
                        beforeParse: function (data) {
                            //console.log(data.Production_2);
                            return data.Production_2;
                        }
                    }
                }
        
            ]
        },

        //--------------------------------------------------------------------------


        editMode: {
            enabled: false
        },

        // qui viene creato il layout della dashboard-------------------------
        // ogni cell del layout ha un proprio id grazie al quale verrà associato un componente
        // l'aspetto grafico dei vari elementi del layout viene definito attraverso il foglio di stile
        // dashboard.css
        gui: {
            layouts: [{
                rows: [{
                    id: 'kpi-wrapper-1',
                        cells: [
                            {id: 'kpi-cell-1'},
                            {id: 'kpi-cell-2'}      
                        ]
                },{
                    id: 'kpi-wrapper-2',
                        cells: [
                            {id: 'kpi-cell-3'},
                            {id: 'kpi-cell-4'}
                        ]
                },{
                    id: 'dashboard-charts-row-1',
                        cells: [
                            {id: 'dashb-barchart-c0'},
                            {id: 'dashb-barchart-c1'}
                        ]         
                }] // end rows
            }] // end layout
        },
        // ------------------------------------------------------------------


        // qui vengono definiti i vari components (KPIs, charts, Data Grid, HTML elements) 
        // e vengono linkati alla cell dove verranno visualizzati
        components: [



// DEFINIZIONE DEI 4 KPI------------------------------------------------------
            {
                type: 'KPI',
                renderTo: 'kpi-cell-1', // collegamento al gui 
                connector: { id: 'kpi_values' },
                columnName: 'kpi1', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text: TR['TotCycles1'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; ">'+TR['nr'][DEFAULT_LANG]+'</span>',              
            }, 

            {
                type: 'KPI',
                renderTo: 'kpi-cell-3', // collegamento al gui 
                connector: { id: 'kpi_values' },
                columnName: 'kpi3', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text: TR['AvgDuration1'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  /*color: '#FF00FF',*/fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; /*color: #FF5733;*/">'+TR['min'][DEFAULT_LANG]+'</span>',              
            }, 

            {
                type: 'KPI',
                renderTo: 'kpi-cell-2', // collegamento al gui 
                connector: { id: 'kpi_values' },
                columnName: 'kpi2', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text: TR['TotCycles2'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  /*color: '#FF00FF',*/fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; /*color: #FF5733;*/">'+TR['nr'][DEFAULT_LANG]+'</span>',              
            },

            {
                type: 'KPI',
                renderTo: 'kpi-cell-4', // collegamento al gui 
                connector: { id: 'kpi_values' },
                columnName: 'kpi4', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text: TR['AvgDuration2'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  /*color: '#FF00FF',*/fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; /*color: #FF5733;*/">'+TR['min'][DEFAULT_LANG]+'</span>',              
            },

    
//GRAFICO CONSUMI PRIMA LINEA------------------       
            {
                sync: {
                    visibility: true,
                    highlight: true,
                    extremes: true
                },
                connector: {
                    id: 'barchart_values_1',
                    columnAssignment: [{
                        seriesId: 'Consumi_1',
                        data: ['Descrizione', 'Peso Materiale']
                    }]
                },
                
                renderTo: 'dashb-barchart-c0',
                type: 'Highcharts',
                title: TR['AlloysConsumption1'][DEFAULT_LANG],
                chartOptions: {
                    ...dashboards_options, // applico le opzioni comuni a tutti i grafici
                    xAxis: {
                        type: 'category'
                    },
                    yAxis: {
                        title: {
                            text: TR['kg'][DEFAULT_LANG]
                        },
                        maxPadding: 0.1, // Riduce il padding sopra il massimo
                        //endOnTick: false, // Evita l'espansione fino al tick successivo
                        min: 0 // Mantiene l'origine a zero
                    },
                    chart: {
                        animation: false,
                        type: 'column',
                        spacing: [30, 30, 30, 20]
                    },

                    tooltip: {

                        valueSuffix: ' <b>'+ TR['kg'][DEFAULT_LANG] + '</b>',
                        borderWidth: 0,
                        backgroundColor: 'none',
                        pointFormat: '<b>{point.name}</b>: <b>{point.y}</b>',
                        headerFormat: '' ,
                        shadow: true,
                        valueDecimals: 1,
                        stickOnContact: true
                    }
                }
            }, 



//GRAFICO CONSUMI SECONDA LINEA------------------       
            {
                renderTo: 'dashb-barchart-c1',
                sync: {
                    visibility: true,
                    highlight: true,
                    extremes: true
                },
                connector: {
                    id: 'barchart_values_2',
                    columnAssignment: [{
                        seriesId: 'Consumi_2',
                        data: ['Descrizione', 'Peso Materiale']
                    }]
                },
                type: 'Highcharts',
                title: TR['AlloysConsumption2'][DEFAULT_LANG],
                chartOptions: {
                    ...dashboards_options, // applico le opzioni comuni a tutti i grafici
                    xAxis: {
                        type: 'category',
                    },
                    yAxis: {
                        title: {
                            text: TR['kg'][DEFAULT_LANG]
                        },
                        //max: 8
                        maxPadding: 0.1, // Riduce il padding sopra il massimo
                        //endOnTick: false, // Evita l'espansione fino al tick successivo
                        min: 0 // Mantiene l'origine a zero
                    },
                    
                    plotOptions: {
                        series: {
                            marker: {
                                radius: 6
                            }
                        }
                    },

                    chart: {
                        animation: false,
                        type: 'column',
                        spacing: [30, 30, 30, 20]
                    },
                    tooltip: {

                        valueSuffix: ' <b>' + TR['kg'][DEFAULT_LANG] + '</b>',
                        borderWidth: 0,
                        backgroundColor: 'none',
                        pointFormat: '<b>{point.name}</b>: <b>{point.y}</b>',
                        headerFormat: '' ,
                        shadow: true,
                        valueDecimals: 1,
                        stickOnContact: true
                    }

                }
            }

    ]

    }, true);
    
 // Avvia il polling manuale con un intervallo di 5 secondi
 //pollData(params, 5000);

}
