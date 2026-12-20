sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/BusyIndicator",
    "sap/ui/export/Spreadsheet"
], (BaseController, Device, MessageToast, JSONModel, Filter, FilterOperator, BusyIndicator, Spreadsheet) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.StockBidReport", {

        onInit() {
            // UI state
            this.getView().setModel(new JSONModel({
                filtersVisible: true,
                resultsVisible: false,
                filters: {
                    stockLotRefNo: "",
                    salesOfficeFrom: "",
                    salesOfficeTo: "",
                    plantFrom: "",
                    plantTo: "",
                    status: "",
                    customer: "",
                    paperMachine: ""
                },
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

            this._loadCustomers();
            this._loadPlants();
            this._loadPaperMachines();
            this._loadAuctionRefs();
            this._loadSalesOffices();

            this.getOwnerComponent().getRouter()
                .getRoute("RouteStockBidReport")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        // Runs every time this page is navigated to: start with empty filters and no results
        _onRouteMatched() {
            this.getView().getModel("ui").setProperty("/filtersVisible", true);
            this._resetFilters();
        },

        _loadSalesOffices() {
            const oUi = this.getView().getModel("ui");
            const oStock = this.getOwnerComponent().getModel("stockLotOdataModel");
            const sBase = oStock.sServiceUrl.replace("/odata/v2", "/odata/v4").replace(/\/$/, "");

            fetch(sBase + "/StockLots?$select=sales_office", { headers: { Accept: "application/json" }, credentials: "include" })
                .then((oResp) => {
                    if (!oResp.ok) {
                        throw new Error(oResp.status);
                    }
                    return oResp.json();
                })
                .then((oData) => {
                    const aRes = Array.isArray(oData) ? oData : (oData.value || []);
                    const aUnique = [...new Set(aRes.map((o) => String(o.sales_office || "").trim()).filter(Boolean))].sort();
                    oUi.setProperty("/salesOffices", aUnique.map((s) => ({ key: s, text: s })));
                })
                .catch(() => {
                    MessageToast.show("Unable to load sales offices");
                });
        },

        _loadPlants() {
            const oUi = this.getView().getModel("ui");
            const oModel = this.getOwnerComponent().getModel("customerOdataModel");

            oModel.read("/Plants", {
                success: (oData) => {
                    oUi.setProperty("/plants", (oData.results || []).map((o) => ({
                        key: String(o.Plant_ID || o.Plant || "").trim(),
                        text: o.Name || o.Plant_Name || o.Plant_ID || o.Plant || ""
                    })));
                },
                error: () => {
                    MessageToast.show("Unable to load plants");
                }
            });
        },

        _loadPaperMachines() {
            const oUi = this.getView().getModel("ui");
            const oStock = this.getOwnerComponent().getModel("stockLotOdataModel");
            const sUrl = oStock.sServiceUrl.replace(/\/odata\/v[24]\/.*$/, "/odata/v4/code-list/PaperMachine");

            fetch(sUrl, { headers: { Accept: "application/json" }, credentials: "include" })
                .then((oResp) => {
                    if (!oResp.ok) {
                        throw new Error(oResp.status);
                    }
                    return oResp.json();
                })
                .then((oData) => {
                    const aRes = (oData.d && oData.d.results) || oData.value || [];
                    oUi.setProperty("/paperMachines", aRes.map((o) => ({
                        key: String(o.code || o.Code || "").trim(),
                        text: o.description || o.name || o.code || o.Code || ""
                    })));
                })
                .catch(() => {
                    MessageToast.show("Unable to load paper machines");
                });
        },

        _loadAuctionRefs() {
            const oUi = this.getView().getModel("ui");
            const oStock = this.getOwnerComponent().getModel("stockLotOdataModel");
            const sBase = oStock.sServiceUrl.replace("/odata/v2", "/odata/v4").replace(/\/$/, "");

            fetch(sBase + "/StockLotAuctions?$select=referenceNo", { headers: { Accept: "application/json" }, credentials: "include" })
                .then((oResp) => {
                    if (!oResp.ok) {
                        throw new Error(oResp.status);
                    }
                    return oResp.json();
                })
                .then((oData) => {
                    const aRes = Array.isArray(oData) ? oData : (oData.value || []);
                    oUi.setProperty("/auctionRefs", aRes.map((v) => {
                        const s = typeof v === "string" ? v : (v.referenceNo || v.auction_referenceNo || "");
                        return { key: s, text: s };
                    }));
                })
                .catch(() => {
                    MessageToast.show("Unable to load open auction references");
                });
        },

        _loadCustomers() {
            const oUi = this.getView().getModel("ui");
            const oModel = this.getOwnerComponent().getModel("customerOdataModel");

            oModel.read("/Customers", {
                success: (oData) => {
                    oUi.setProperty("/customers", (oData.results || []).map((o) => ({
                        key: (o.Customer_ID || "").trim(),
                        text: o.Customer_Name
                    })));
                },
                error: () => {
                    MessageToast.show("Unable to load customers");
                }
            });
        },

        _plantFilter(sValue) {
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

        onPlantSuggest(oEvent) {
            const oBinding = oEvent.getSource().getBinding("suggestionItems");
            if (oBinding) {
                oBinding.filter(this._plantFilter((oEvent.getParameter("suggestValue") || "").trim()));
            }
        },

        onPlantValueHelp(oEvent) {
            const oInput = oEvent.getSource();
            const oBinding = oInput.getBinding("suggestionItems");
            if (oBinding) {
                oBinding.filter([]);
            }
            oInput.focus();
            setTimeout(() => oInput.showItems(() => true), 0);
        },

        onCustomerSuggest(oEvent) {
            const oBinding = oEvent.getSource().getBinding("suggestionItems");
            if (oBinding) {
                oBinding.filter(this._plantFilter((oEvent.getParameter("suggestValue") || "").trim()));
            }
        },

        onCustomerValueHelp(oEvent) {
            const oInput = oEvent.getSource();
            const oBinding = oInput.getBinding("suggestionItems");
            if (oBinding) {
                oBinding.filter([]);
            }
            oInput.focus();
            setTimeout(() => oInput.showItems(() => true), 0);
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

        // ---- Reset button: clears all filters and results, then confirms ----
        onReset() {
            this._resetFilters();
            MessageToast.show("Filters have been reset");
        },

        // Clears all filters and hides the results (dropdown data is kept). No toast.
        _resetFilters() {
            const oUi = this.getView().getModel("ui");

            // bound filters
            oUi.setProperty("/filters", {
                stockLotRefNo: "",
                salesOfficeFrom: "",
                salesOfficeTo: "",
                plantFrom: "",
                plantTo: "",
                status: "",
                customer: "",
                paperMachine: ""
            });

            // clear any text typed into the fields without selecting an item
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

            // clear the validation state on the mandatory field
            const oRefCombo = this.byId("idStockLotRefCombo");
            if (oRefCombo) {
                oRefCombo.setValueState("None");
                oRefCombo.setValueStateText("");
            }

            // results + table search
            oUi.setProperty("/results", []);
            oUi.setProperty("/resultsVisible", false);
            const oSearchField = this.byId("idBidReportTableSearch");
            if (oSearchField) {
                oSearchField.setValue("");
            }
            const oTable = this.byId("idBidReportTable");
            const oBinding = oTable && oTable.getBinding("items");
            if (oBinding) {
                oBinding.filter([]);
            }
        },

        onSearch() {
            const oUi = this.getView().getModel("ui");
            const oF = oUi.getProperty("/filters");

            // Mandatory: Stock lot reference number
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
            const sCustomer = oF.customer ? esc(oF.customer) : "";

            const aCond = [];
            if (oF.stockLotRefNo && oF.stockLotRefNo.trim()) {
                aCond.push(`auction/referenceNo eq '${esc(oF.stockLotRefNo)}'`);
            }
            if (oF.status) {
                aCond.push(`auction/status eq '${esc(oF.status)}'`);
            }
            if (oF.plantFrom && oF.plantTo) {
                aCond.push(`plant ge '${esc(oF.plantFrom)}' and plant le '${esc(oF.plantTo)}'`);
            } else if (oF.plantFrom || oF.plantTo) {
                aCond.push(`plant eq '${esc(oF.plantFrom || oF.plantTo)}'`);
            }
            if (oF.salesOfficeFrom && oF.salesOfficeTo) {
                aCond.push(`sales_office ge '${esc(oF.salesOfficeFrom)}' and sales_office le '${esc(oF.salesOfficeTo)}'`);
            } else if (oF.salesOfficeFrom || oF.salesOfficeTo) {
                aCond.push(`sales_office eq '${esc(oF.salesOfficeFrom || oF.salesOfficeTo)}'`);
            }
            if (oF.paperMachine) {
                aCond.push(`machine eq '${esc(oF.paperMachine)}'`);
            }


            const oModel = this.getOwnerComponent().getModel("stockLotOdataModel");
            const sBase = oModel.sServiceUrl.replace("/odata/v2", "/odata/v4").replace(/\/$/, "");

            // Query options: optional $filter + always $expand=bids($expand=invitedDealer)
            const aParams = [];
            if (aCond.length) {
                aParams.push("$filter=" + encodeURIComponent(aCond.join(" and ")));
            }
            aParams.push("$expand=bids($expand=invitedDealer)");
            const sUrl = sBase + "/StockLots?" + aParams.join("&");

            BusyIndicator.show(0);

            fetch(sUrl, { headers: { Accept: "application/json" }, credentials: "include" })
                .then((oResp) => {
                    if (!oResp.ok) {
                        throw new Error(oResp.status);
                    }
                    return oResp.json();
                })
                .then((oData) => {
                    console.log("StockLots", oData);
                    const aLots = Array.isArray(oData) ? oData : (oData.value || []);

                    // One row per bid; a lot without bids still gets one row
                    // customer ID -> customer name lookup from the loaded customers list
                    const oCustMap = {};
                    (oUi.getProperty("/customers") || []).forEach((c) => {
                        oCustMap[c.key] = c.text;
                    });

                    const aRows = [];
                    aLots.forEach((oLot) => {
                        const sCustId = String(oLot.customerId || oLot.customer_ID || oLot.customer || "").trim();
                        const oBase = {
                            customer: sCustId,
                            customerName: oCustMap[sCustId] || "",
                            lotNumber: oLot.lotNumber || "",
                            stockLotRefNo: oLot.auction_referenceNo || "",
                            oldSalesOrder: oLot.orderId || "",
                            oldSalesItem: oLot.item || "",
                            matClassification: oLot.category || "",
                            plant: oLot.plant || "",
                            salesOffice: oLot.sales_office || "",
                            paperMachine: oLot.machine_code || oLot.machine || "",
                            type: oLot.type_code || oLot.stockType_code || "",
                            description: oLot.description || oLot.prod_code || "",
                            storageLocation: oLot.sloc || "",
                            materialNumber: oLot.materialNo || ""
                        };
                        const aBids = Array.isArray(oLot.bids) ? oLot.bids : [];

                        if (!aBids.length) {
                            aRows.push(Object.assign({}, oBase, {
                                oldCustomer: "",
                                oldCustomerName: "",
                                statusOfSlotItem: ""
                            }));
                            return;
                        }

                        aBids.forEach((oBid) => {
                            const oDealer = oBid.invitedDealer || {};
                            aRows.push(Object.assign({}, oBase, {
                                oldCustomer: oDealer.customerId || "",
                                oldCustomerName: oDealer.customerName || "",
                                statusOfSlotItem: oBid.status || ""
                            }));
                        });
                    });

                    BusyIndicator.hide();
                    oUi.setProperty("/results", aRows);
                    oUi.setProperty("/resultsVisible", true);
                    if (!aRows.length) {
                        MessageToast.show("No records found");
                    }

                    const oSearchField = this.byId("idBidReportTableSearch");
                    if (oSearchField) {
                        oSearchField.setValue("");
                    }
                    const oBinding = this.byId("idBidReportTable").getBinding("items");
                    if (oBinding) {
                        oBinding.filter([]);
                    }
                })
                .catch((oErr) => {
                    BusyIndicator.hide();
                    MessageToast.show("Unable to load bid report: " + oErr.message);
                });
        },

        onTableSearch(oEvent) {
            const sQuery = (oEvent.getParameter("newValue") ?? oEvent.getParameter("query") ?? "").trim();
            const oBinding = this.byId("idBidReportTable").getBinding("items");
            if (!oBinding) {
                return;
            }
            if (!sQuery) {
                oBinding.filter([]);
                return;
            }
            const aFields = [
                "customer", "customerName", "lotNumber", "stockLotRefNo", "oldSalesOrder", "oldSalesItem", "oldCustomer",
                "oldCustomerName", "matClassification", "statusOfSlotItem", "plant",
                "salesOffice", "paperMachine", "type", "description", "storageLocation", "materialNumber"
            ];
            oBinding.filter(new Filter({
                filters: aFields.map((sField) => new Filter(sField, FilterOperator.StartsWith, sQuery)),
                and: false
            }));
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