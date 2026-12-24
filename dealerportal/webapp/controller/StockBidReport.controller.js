sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "com/itc/dealerportal/utils/service/CustomerValueHelp",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/BusyIndicator",
    "sap/ui/export/Spreadsheet"
], (BaseController, CustomerValueHelp, MessageToast, JSONModel, Filter, FilterOperator, BusyIndicator, Spreadsheet) => {
    "use strict";

    const emptyFilters = () => ({
        stockLotRefNo: "",
        salesOfficeFrom: "",
        salesOfficeTo: "",
        plantFrom: "",
        plantTo: "",
        status: "",
        paperMachine: ""
    });

    return BaseController.extend("com.itc.dealerportal.controller.StockBidReport", {

        onInit() {
            this.getView().setModel(new JSONModel({
                filtersVisible: true,
                resultsVisible: false,
                filters: emptyFilters(),
                statuses: [
                    { key: "OPEN", text: "Open" },
                    { key: "CLOSED", text: "Closed" }
                ],
                customers: [],
                plants: [],
                paperMachines: [],
                auctionRefs: [],
                salesOffices: [],
                results: []
            }), "ui");
            // JSONModel lists stop at 100 entries by default
            this.getView().getModel("ui").setSizeLimit(100000);

            this.getOwnerComponent().getRouter()
                .getRoute("RouteStockBidReport")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        // Runs every time this page is navigated to: start with empty filters and no results
        _onRouteMatched() {
            this.getView().getModel("ui").setProperty("/filtersVisible", true);
            this._resetFilters();

            // Reloaded on every visit so the dropdowns follow the selected ERP
            this._loadCustomers();
            this._loadPlants();
            this._loadAuctionRefs();
            this._loadSalesOffices();
            this._loadPaperMachines();
        },

        // ---- OData V2 helpers ----
        _getStockModel() {
            return this.getOwnerComponent().getModel("stockLotOdataModel");
        },

        // Reads every page of an entity set (follows __next)
        _readAll(oModel, sPath, mParams = {}) {
            return new Promise((resolve, reject) => {
                const aAll = [];
                const fnRead = (mUrlParams) => oModel.read(sPath, {
                    urlParameters: mUrlParams,
                    success: (oData) => {
                        aAll.push(...(oData.results || []));
                        const aNext = oData.__next &&
                            /[?&](\$skiptoken|\$skip)=([^&]+)/.exec(decodeURIComponent(oData.__next));
                        if (aNext) {
                            fnRead(Object.assign({}, mParams, { [aNext[1]]: aNext[2] }));
                        } else {
                            resolve(aAll);
                        }
                    },
                    error: reject
                });
                fnRead(mParams);
            });
        },

        // ---- Dropdown data ----
        _loadSalesOffices() {
            const oUi = this.getView().getModel("ui");

            this._readAll(this._getStockModel(), "/StockLots", { "$select": "sales_office" })
                .then((aRes) => {
                    const aUnique = [...new Set(aRes.map((o) => String(o.sales_office || "").trim()).filter(Boolean))].sort();
                    oUi.setProperty("/salesOffices", aUnique.map((s) => ({ key: s, text: s })));
                })
                .catch(() => MessageToast.show("Unable to load sales offices"));
        },

        _loadPlants() {
            const oUi = this.getView().getModel("ui");
            const oModel = this.getOwnerComponent().getModel("customerOdataModel");

            this._readAll(oModel, "/Plants")
                .then((aRes) => {
                    oUi.setProperty("/plants", aRes.map((o) => ({
                        key: String(o.Plant_ID || o.Plant || "").trim(),
                        text: o.Name || o.Plant_Name || o.Plant_ID || o.Plant || ""
                    })));
                })
                .catch(() => MessageToast.show("Unable to load plants"));
        },

        _loadPaperMachines() {
            const oUi = this.getView().getModel("ui");
            const oModel = this.getOwnerComponent().getServiceModel("code-list");

            console.log("code-list URL:", oModel.sServiceUrl);
            oModel.metadataLoaded(true).catch((oError) => console.error("code-list metadata failed", oError));

            this._readAll(oModel, "/PaperMachine")
                .then((aRes) => {
                    oUi.setProperty("/paperMachines", aRes.map((o) => ({
                        key: String(o.code || o.Code || "").trim(),
                        text: o.description || o.name || o.code || o.Code || ""
                    })));
                })
                .catch(() => MessageToast.show("Unable to load paper machines"));
        },

        _loadAuctionRefs() {
            const oUi = this.getView().getModel("ui");

            this._readAll(this._getStockModel(), "/StockLotAuctions", { "$select": "referenceNo" })
                .then((aRes) => {
                    oUi.setProperty("/auctionRefs", aRes.map((o) => {
                        const s = o.referenceNo || o.auction_referenceNo || "";
                        return { key: s, text: s };
                    }));
                })
                .catch(() => MessageToast.show("Unable to load open auction references"));
        },

        _loadCustomers() {
            const oUi = this.getView().getModel("ui");
            const oModel = this.getOwnerComponent().getModel("customerOdataModel");

            this._readAll(oModel, "/Customers")
                .then((aRes) => {
                    oUi.setProperty("/customers", aRes.map((o) => ({
                        key: (o.Customer_ID || "").trim(),
                        text: o.Customer_Name
                    })));
                })
                .catch(() => MessageToast.show("Unable to load customers"));
        },

        // ---- Suggestions / value help ----
        _keyTextFilter(sValue) {
            if (!sValue) {
                return [];
            }
            return [new Filter({
                filters: [
                    new Filter("key", FilterOperator.Contains, sValue),
                    new Filter("text", FilterOperator.Contains, sValue)
                ],
                and: false
            })];
        },

        _filterSuggestions(oEvent) {
            const oBinding = oEvent.getSource().getBinding("suggestionItems");
            if (oBinding) {
                oBinding.filter(this._keyTextFilter((oEvent.getParameter("suggestValue") || "").trim()));
            }
        },

        _openSuggestions(oEvent) {
            const oInput = oEvent.getSource();
            const oBinding = oInput.getBinding("suggestionItems");
            if (oBinding) {
                oBinding.filter([]);
            }
            oInput.focus();
            setTimeout(() => oInput.showItems(() => true), 0);
        },

        onPlantSuggest(oEvent) {
            this._filterSuggestions(oEvent);
        },

        onPlantValueHelp(oEvent) {
            this._openSuggestions(oEvent);
        },

        onCustomerValueHelp(oEvent) {
            CustomerValueHelp.open(this.getView(), oEvent.getSource());
        },

        onToggleFilters() {
            const oUi = this.getView().getModel("ui");
            oUi.setProperty("/filtersVisible", !oUi.getProperty("/filtersVisible"));
        },

        onRefNoChange(oEvent) {
            const oCombo = oEvent.getSource();
            if (oCombo.getSelectedKey()) {
                oCombo.setValueState("None");
                oCombo.setValueStateText("");
            }
        },

        onReset() {
            this._resetFilters();
            MessageToast.show("Filters have been reset");
        },

        // Clears all filters and hides the results (dropdown data is kept)
        _resetFilters() {
            const oUi = this.getView().getModel("ui");
            oUi.setProperty("/filters", emptyFilters());

            [
                "idStockLotRefCombo", "idSalesOfficeFrom", "idSalesOfficeTo",
                "idPlantFrom", "idPlantTo", "idStatusCombo",
                "idCustomerCombo", "idPaperMachineCombo"
            ].forEach((sId) => {
                const oCtrl = this.byId(sId);
                if (oCtrl) {
                    oCtrl.setValue("");
                }
            });

            const oCustomer = this.byId("idCustomerCombo");
            if (oCustomer) {
                oCustomer.removeAllTokens();
            }

            const oRefCombo = this.byId("idStockLotRefCombo");
            if (oRefCombo) {
                oRefCombo.setValueState("None");
                oRefCombo.setValueStateText("");
            }

            oUi.setProperty("/results", []);
            oUi.setProperty("/resultsVisible", false);
            this._clearTableSearch();
        },

        _clearTableSearch() {
            const oSearchField = this.byId("idBidReportTableSearch");
            if (oSearchField) {
                oSearchField.setValue("");
            }
            const oTable = this.byId("idBidReportTable");
            const oBinding = oTable && oTable.getBinding("rows");
            if (oBinding) {
                oBinding.filter([]);
            }
            this._fitTableRows();
        },

        // Rows shown = rows of data (max 10, then scroll)
        _fitTableRows() {
            const oTable = this.byId("idBidReportTable");
            const oBinding = oTable && oTable.getBinding("rows");
            if (oBinding) {
                oTable.setVisibleRowCount(Math.min(Math.max(oBinding.getLength(), 1), 10));
            }
        },

        // ---- Search ----
        onSearch() {
            const oUi = this.getView().getModel("ui");
            const oF = oUi.getProperty("/filters");
            const oRefCombo = this.byId("idStockLotRefCombo");

            if (!oF.stockLotRefNo || !String(oF.stockLotRefNo).trim()) {
                oRefCombo.setValueState("Error");
                oRefCombo.setValueStateText("Please select a Stock lot reference number");
                oUi.setProperty("/resultsVisible", false);
                MessageToast.show("Please select a Stock lot reference number to search");
                return;
            }
            oRefCombo.setValueState("None");
            oRefCombo.setValueStateText("");

            const esc = (s) => String(s).trim().replace(/'/g, "''");
            const aCond = [`auction/referenceNo eq '${esc(oF.stockLotRefNo)}'`];
            const addRange = (sField, sFrom, sTo) => {
                if (sFrom && sTo) {
                    aCond.push(`${sField} ge '${esc(sFrom)}' and ${sField} le '${esc(sTo)}'`);
                } else if (sFrom || sTo) {
                    aCond.push(`${sField} eq '${esc(sFrom || sTo)}'`);
                }
            };
            if (oF.status) {
                aCond.push(`auction/status eq '${esc(oF.status)}'`);
            }
            addRange("plant", oF.plantFrom, oF.plantTo);
            addRange("sales_office", oF.salesOfficeFrom, oF.salesOfficeTo);
            if (oF.paperMachine) {
                aCond.push(`machine eq '${esc(oF.paperMachine)}'`);
            }

            BusyIndicator.show(0);

            this._readAll(this._getStockModel(), "/StockLots", {
                "$filter": aCond.join(" and "),
                "$expand": "bids/invitedDealer"
            })
                .then((aLots) => {
                    BusyIndicator.hide();
                    this._showResults(aLots);
                })
                .catch(() => {
                    BusyIndicator.hide();
                    MessageToast.show("Unable to load bid report");
                });
        },

        // One row per bid; a lot without bids still gets one row
        _showResults(aLots) {
            const oUi = this.getView().getModel("ui");
            const mCustomers = {};
            (oUi.getProperty("/customers") || []).forEach((c) => {
                mCustomers[c.key] = c.text;
            });

            const aRows = [];
            aLots.forEach((oLot) => {
                const sCustId = String(oLot.customerId || oLot.customer_ID ||
                    (typeof oLot.customer === "string" ? oLot.customer : "")).trim();
                const oBase = {
                    customer: sCustId,
                    customerName: mCustomers[sCustId] || "",
                    lotNumber: String(oLot.lotNumber || ""),
                    stockLotRefNo: oLot.auction_referenceNo || "",
                    oldSalesOrder: oLot.orderId || "",
                    oldSalesItem: String(oLot.item || ""),
                    matClassification: oLot.category || "",
                    plant: oLot.plant || "",
                    salesOffice: oLot.sales_office || "",
                    paperMachine: oLot.machine_code || (typeof oLot.machine === "string" ? oLot.machine : ""),
                    type: oLot.type_code || oLot.stockType_code || "",
                    description: oLot.description || oLot.prod_code || "",
                    storageLocation: oLot.sloc || "",
                    materialNumber: oLot.materialNo || "",
                    statusOfSlotItem: oLot.status || ""
                };
                // V2 expanded collections arrive as { results: [] }
                const aBids = (oLot.bids && oLot.bids.results) || [];

                if (!aBids.length) {
                    aRows.push(Object.assign({}, oBase, {
                        oldCustomer: "",
                        oldCustomerName: ""
                    }));
                    return;
                }

                aBids.forEach((oBid) => {
                    const oDealer = oBid.invitedDealer || {};
                    aRows.push(Object.assign({}, oBase, {
                        oldCustomer: oDealer.customerId || "",
                        oldCustomerName: oDealer.customerName || ""
                    }));
                });
            });

            oUi.setProperty("/results", aRows);
            oUi.setProperty("/resultsVisible", true);
            this._clearTableSearch();
            if (!aRows.length) {
                MessageToast.show("No records found");
            }
        },

        onTableSearch(oEvent) {
            const sQuery = (oEvent.getParameter("newValue") ?? oEvent.getParameter("query") ?? "").trim();
            const oBinding = this.byId("idBidReportTable").getBinding("rows");
            if (!oBinding) {
                return;
            }
            const aFields = [
                "customer", "customerName", "lotNumber", "stockLotRefNo", "oldSalesOrder", "oldSalesItem", "oldCustomer",
                "oldCustomerName", "matClassification", "statusOfSlotItem", "plant",
                "salesOffice", "paperMachine", "type", "description", "storageLocation", "materialNumber"
            ];
            oBinding.filter(sQuery ? new Filter({
                filters: aFields.map((sField) => new Filter(sField, FilterOperator.StartsWith, sQuery)),
                and: false
            }) : []);
            this._fitTableRows();
        },

        onExport() {
            const aData = this.getView().getModel("ui").getProperty("/results");
            const aCols = [
                { label: "Customer", property: "customer" },
                { label: "Customer Name", property: "customerName" },
                { label: "Lot Number", property: "lotNumber" },
                { label: "Stock lot Ref No", property: "stockLotRefNo" },
                { label: "Old Sales Order", property: "oldSalesOrder" },
                { label: "Old Sales Item", property: "oldSalesItem" },
                { label: "Old Customer", property: "oldCustomer" },
                { label: "Old Customer Name", property: "oldCustomerName" },
                { label: "Mat Classification", property: "matClassification" },
                { label: "Status Of Slot Item", property: "statusOfSlotItem" },
                { label: "Plant", property: "plant" },
                { label: "Sales Office", property: "salesOffice" },
                { label: "Paper Machine", property: "paperMachine" },
                { label: "Type", property: "type" },
                { label: "Description", property: "description" },
                { label: "Storage Location", property: "storageLocation" },
                { label: "Material Number", property: "materialNumber" }
            ];
            new Spreadsheet({
                workbook: { columns: aCols },
                dataSource: aData,
                fileName: "Bid_Report.xlsx"
            }).build().finally(() => { /* no-op */ });
        },

        onSettings() {
            MessageToast.show("Table settings - to be implemented");
        },

        onMultiSelect() {
            MessageToast.show("Multiple selection - to be implemented");
        }

    });
});