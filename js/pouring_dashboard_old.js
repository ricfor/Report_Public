
let board ;

let enableAutorefreshCheckbox;

let dbDataDashboard

// Variabile globale per tenere traccia dell'ID dell'intervallo di refresh dati
let pollingIntervalId;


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
async  function loadDashboardChart(cell, menuId, params) {


    await DrawDashboardChart (cell, menuId, params);


    console.log('Connettori nel dataPool:', board.dataPool.connectors);

    
       // Gestione del click sul checkbox enableAutorefresh
       enableAutorefreshCheckbox.on('change', async (e) => {
        let refreshRate = CONFIG.dashboardRefreshTime_s * 1000;  //converto in millisecondi l'impostazione di config

           if (e.target.checked) {
               console.log('Polling attivato');
               pollData(menuId, params, CONFIG.dashboardRefreshTime_s * 1000);
               // Avvia il polling per i dati del grafico e le KPI
               (await board.dataPool.getConnector('kpi_values')).startPolling(refreshRate);
               (await board.dataPool.getConnector('barchart_values')).startPolling(refreshRate);
               (await board.dataPool.getConnector('linechart_values')).startPolling(refreshRate);

           } else {
               stopPolling();

           }
       });
    
       enableAutorefresh.click();   // simulo il click su  enableAutorefresh automaticamente da codice

}




// Funzione per fermare il polling
const stopPolling = async() => {
    // Controlla se l'intervallo è in esecuzione
    if (pollingIntervalId) {
        clearInterval(pollingIntervalId); // Ferma l'intervallo di polling
        pollingIntervalId = null; // Resetta l'ID dell'intervallo
        (await board.dataPool.getConnector('kpi_values')).stopPolling();
        (await board.dataPool.getConnector('barchart_values')).stopPolling();
        (await board.dataPool.getConnector('linechart_values')).stopPolling();
        console.log('Polling disattivato');
    }
};






const pollData = async (menuId, params, interval) => {
    pollingIntervalId = setInterval(async () => {
        try {

            const res = await fetch("data/get_pouring_dashboard_data.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ spName: menuId, params:params })
            });
            if (!res.ok) throw new Error("Errore nel recupero dei dati");
            
            dbDataDashboard = await res.json();
            console.log('Dati ricevuti dal refresh polling:', dbDataDashboard);

            const kpi_values_Connector = await board.dataPool.getConnector('kpi_values');
            kpi_values_Connector.options.data =dbDataDashboard;
            
            const barchart_values_Connector = await board.dataPool.getConnector('barchart_values');
            barchart_values_Connector.options.data =dbDataDashboard;

            const linechart_values_Connector = await board.dataPool.getConnector('linechart_values');
            linechart_values_Connector.options.data =dbDataDashboard;


        } catch (error) {
            console.error('Errore durante il refresh polling:', error);
        }
    }, interval);
};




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
            let simulatedUrl = `../data/get_pouring_dashboard_data.php?spName=${encodeURIComponent(menuId)}`;
            for (const key in params) {
                if (params.hasOwnProperty(key)) {
                    simulatedUrl += `&params[${encodeURIComponent(key)}]=${encodeURIComponent(params[key])}`;
                }
            }
        console.log("[dashboard.js][DrawDashboardChart] URL per debug:", simulatedUrl);


    // 2. Recupero dati
    const res = await fetch("data/get_pouring_dashboard_data.php", {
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
                    id: 'barchart_values',
                    type: 'JSON',
                    options: {
                        firstRowAsNames: false,
                        orientantion: 'columns',
                        columnNames: ['Modello', 'Items Prodotti',  'Peso Ghisa'],
                        data:dbDataDashboard,
                        beforeParse: function (data) {
                            //console.log(data.Production);
                            return data.Production;
                        }
                    }
                },
        
                {
                    id: 'linechart_values',
                    type: 'JSON',
                    options: {
                        firstRowAsNames: false,
                        columnNames: ['timestamp', 'diffs', 'cadence', 'items_counter'],

                        data:dbDataDashboard,

                        beforeParse: function (data) {
                            return data.Details.map(
                                el => el
                            );
                        }
                    }
                }]
        },

        //--------------------------------------------------------------------------


        editMode: {
            enabled: false
        },

        // qui viene creato il layout della dashboard-------------------------
        // ogni cell del layout ha un proprio id grazie al quale verrà associato un component
        // l'aspetto grafico dei vari elementi del layout viene definito attraverso il foglio di stile
        // dashboard.css
        gui: {
            layouts: [{
                rows: [{
                    id: 'kpi-wrapper-1',
                        cells: [
                            {id: 'kpi-cell-1'},
                            {id: 'kpi-cell-2'},
                            {id: 'kpi-cell-3'},
                            {id: 'kpi-cell-4'}
                        ]
                },{
                    id: 'kpi-wrapper-2',
                        cells: [
                            {id: 'kpi-cell-5'},
                            {id: 'kpi-cell-6'},
                            {id: 'kpi-cell-7'},
                            {id: 'kpi-cell-8'}
                        ]
                },{
                    id: 'dashboard-charts-row-1',
                        cells: [
                            {id: 'dashboard-col-0'},
                            {id: 'dashboard-col-1'}
                        ]
                },{
                    id: 'dashboard-charts-row-2',
                        cells: [
                            {id: 'dashboard-col-2'}
                        ]
                }] // end rows
            }] // end layout
        },
        // ------------------------------------------------------------------


        // qui vengono definiti i vari components (KPIs, charts, Data Grid, HTML elements) 
        // e vengono linkati alla cell dove verranno visualizzati
        components: [



// DEFINIZIONE DEGLI 8 KPI------------------------------------------------------
            {
                type: 'KPI',
                renderTo: 'kpi-cell-1', // collegamento al gui 
                connector: { id: 'kpi_values' },
                columnName: 'kpi1', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text: TR['Total Poured Moulds'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; ">'+TR['moulds'][DEFAULT_LANG]+'</span>',              
            }, 

            {
                type: 'KPI',
                renderTo: 'kpi-cell-5', // collegamento al gui 
                connector: { id: 'kpi_values' },
                columnName: 'kpi5', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text: TR['Total Discarded Moulds'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  /*color: '#FF00FF',*/fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; /*color: #FF5733;*/">'+TR['moulds'][DEFAULT_LANG]+'</span>',              
            }, 

            {
                type: 'KPI',
                renderTo: 'kpi-cell-2', // collegamento al gui 
                connector: { id: 'kpi_values' },
                columnName: 'kpi2', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text: TR['Poured in Camera Mode'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  /*color: '#FF00FF',*/fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; /*color: #FF5733;*/">'+TR['moulds'][DEFAULT_LANG]+'</span>',              
            },

            {
                type: 'KPI',
                renderTo: 'kpi-cell-6', // collegamento al gui 
                connector: { id: 'kpi_values' },
                columnName: 'kpi6', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text: TR['Poured in Manual Mode'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  /*color: '#FF00FF',*/fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; /*color: #FF5733;*/">'+TR['moulds'][DEFAULT_LANG]+'</span>',              
            },


            {
                type: 'KPI',
                renderTo: 'kpi-cell-3',
                connector: { id: 'kpi_values' },
                columnName: 'kpi3', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text:  TR['AVG Iron Temperature'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  /*color: '#FF00FF',*/fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; /*color: #FF5733;*/">°C</span>',

            }, 

            {
                type: 'KPI',
                renderTo: 'kpi-cell-7',
                connector: { id: 'kpi_values' },
                columnName: 'kpi7', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text: TR['AVG Pouring Cadence'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  /*color: '#FF00FF',*/fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; /*color: #FF5733;*/">'+TR['moulds per hour'][DEFAULT_LANG]+'</span>',

            }, 
            {
                type: 'KPI',
                renderTo: 'kpi-cell-4',
                connector: { id: 'kpi_values' },
                columnName: 'kpi4', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text: TR['AVG Pouring Duration'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  /*color: '#FF00FF',*/fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; /*color: #FF5733;*/">s</span>',
            }, 
            {
                type: 'KPI',
                renderTo: 'kpi-cell-8',
                connector: { id: 'kpi_values' },
                columnName: 'kpi8', // valore preso dal connector
                style:  {   fontSize: '18px',   fontWeight:'bold'},// stile font valore
                //valueFormat: '<span style=" margin-top: 10px; color: #FF5733;">{value}</span>', // formattazione valore
                title: {
                        text: TR['Inoculant Consumption'][DEFAULT_LANG],
                        style:  {   fontSize: '15px',  /*color: '#FF00FF',*/fontWeight:'bold'} //stile titolo
                },
                subtitle:'<span style=" margin-top: 5px; font-size: 15px; /*color: #FF5733;*/">kg</span>',
            }, 




    
//GRAFICO MODELLI PRODOTTI------------------        
            {
                sync: {
                    visibility: true,
                    highlight: true,
                    extremes: true
                },
                connector: {
                    id: 'barchart_values',
                    columnAssignment: [{
                        seriesId: 'Items Prodotti',
                        data: ['Modello', 'Items Prodotti']
                    }]
                },
                
                renderTo: 'dashboard-col-0',
                type: 'Highcharts',
                title: TR['Produced Models'][DEFAULT_LANG],
                chartOptions: {
                    ...dashboards_options, // applico le opzioni comuni a tutti i grafici
                    xAxis: {
                        type: 'category'
                    },
                    yAxis: {
                        title: {
                            text: TR['moulds'][DEFAULT_LANG]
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

                        valueSuffix: ' <b>' + TR['moulds'][DEFAULT_LANG] + '</b>',
                        borderWidth: 0,
                        backgroundColor: 'none',
                        pointFormat: ' <b>{point.y}</b>',
                        //headerFormat: TR['Iron Weight'][DEFAULT_LANG] ,
                        headerFormat: '' ,
                        shadow: true,
                        valueDecimals: 0,
                        stickOnContact: true
                    }
                }
            }, 



//GRAFICO CONSUMO GHISA------------------       
            {
                renderTo: 'dashboard-col-1',
                sync: {
                    visibility: true,
                    highlight: true,
                    extremes: true
                },
                connector: {
                    id: 'barchart_values',
                    columnAssignment: [{
                        seriesId: 'Peso Ghisa',
                        data: ['Modello', 'Peso Ghisa']
                    }]
                },
                type: 'Highcharts',
                title: TR['Iron Consumption'][DEFAULT_LANG],
                chartOptions: {
                    ...dashboards_options, // applico le opzioni comuni a tutti i grafici
                    xAxis: {
                        type: 'category',
                    },
                    yAxis: {
                        title: {
                            text: ' kg x 1000'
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

                        valueSuffix: ' <b>' + TR['tons'][DEFAULT_LANG] + '</b>',
                        borderWidth: 0,
                        backgroundColor: 'none',
                        pointFormat: ' <b>{point.y}</b>',
                        //headerFormat: TR['Iron Weight'][DEFAULT_LANG] ,
                        headerFormat: '' ,
                        shadow: true,
                        valueDecimals: 1,
                        stickOnContact: true
                    }

                }
            }, 














//GRAFICO CADENZA COLATA------------------  POSSONO ESSERE GESTITE PIU SERIE DATI     
        {
            renderTo: 'dashboard-col-2',

            connector: {
                id: 'linechart_values',
                columnAssignment: [{
                    seriesId: 'read',
                    data: ['timestamp', 'cadence']
                }]
            },

            type: 'Highcharts',
            title: TR['Pouring Cadence'][DEFAULT_LANG],
            data: {
                enablePolling: enableAutorefreshCheckbox.checked === true,
                dataRefreshRate: parseInt( CONFIG.dashboardRefreshTime_s, 10)
            },

            sync: {
                highlight: true,
            },


            chartOptions: {
                ...dashboards_options, // applico le opzioni comuni a tutti i grafici
                chart: {
                    type: 'spline'
                },
                xAxis: {
                    type: 'datetime',
                },
                yAxis: {
                    title: {
                        text: TR['Cadence'][DEFAULT_LANG]
                    }
                },

                
                legend: {
                    enabled: false,
                    labelFormatter: function () {
                        const result =
                            this.name.replace(/([A-Z])/g, ' $1').toLowerCase();
                        return result.charAt(0).toUpperCase() + result.slice(1);
                    }
                },


                tooltip: {
                    enabled:true,
                    valueSuffix: ' <b>'+ TR['moulds per hour'][DEFAULT_LANG] + '</b>',
                    borderWidth: 0,
                    backgroundColor: 'none',
                    pointFormat: '<b>{point.y}</b>',
                    headerFormat: '',
                    shadow: true,
                    valueDecimals: 0
                },

                
                plotOptions: {
                    series: {
                        marker: {
                            radius: 0
                        }
                    }
                }
                

            }


        }]


    }, true);
    
 // Avvia il polling manuale con un intervallo di 5 secondi
 //pollData(params, 5000);

}
