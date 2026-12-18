sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, JSONModel, MessageToast, MessageBox, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("com.itc.dealerportal.controller.StockLotApplication", {

        onInit: function () {
            this.getView().setModel(new JSONModel({
                searched: false,
                header: {
                    referenceNo: "",
                    consignee: "",
                    dealerQuotation: "",
                    deliveryAddress: ""
                },
                references: [],
                consignees: [],
                addresses: [],
                stocks: []
            }), "stockLot");

            this.getOwnerComponent().getRouter()
                .getRoute("RouteStockLotApplication")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        // Runs every time this page is navigated to: start with a clean page
        _onRouteMatched: function () {
            this._resetAll();
            this._loadReferences();
            this._loadConsignees();
        },

        _loadConsignees: function () {
            var oModel = this.getView().getModel("stockLot");
            var sBase = this.getOwnerComponent().getModel("stockLotOdataModel").sServiceUrl
                .replace(/\/odata\/v[24]\/.*$/, "/odata/v4/zdealerportal");
            var aAll = [];

            // follows @odata.nextLink (server returns 1000 records per page)
            var fnPage = function (sUrl) {
                return this._get(sUrl).then(function (oData) {
                    aAll = aAll.concat(oData.value || []);
                    var sNext = oData["@odata.nextLink"];
                    if (sNext) {
                        return fnPage(/^https?:/.test(sNext) ? sNext : sBase + "/" + sNext);
                    }
                });
            }.bind(this);

            fnPage(sBase + "/ConsigneeSet?$filter=" + encodeURIComponent("App eq 'S_create'"))
                .then(function () {
                    var oSeen = {};
                    var aCons = [];
                    aAll.forEach(function (o) {
                        var sKey = String(o.Customer_Id || "").trim();
                        if (!sKey || oSeen[sKey]) {
                            return;
                        }
                        oSeen[sKey] = true;
                        aCons.push({ key: sKey, name: o.Name || "", text: sKey + " - " + (o.Name || "") });
                    });
                    oModel.setProperty("/consignees", aCons);
                })
                .catch(function () {
                    MessageToast.show("Unable to load consignees");
                });
        },

        _getV4Base: function () {
            return this.getOwnerComponent().getModel("stockLotOdataModel").sServiceUrl
                .replace("/odata/v2", "/odata/v4").replace(/\/$/, "");
        },

        _get: function (sUrl) {
            return fetch(sUrl, { headers: { Accept: "application/json" }, credentials: "include", cache: "no-store" })
                .then(function (oResp) {
                    if (!oResp.ok) {
                        throw new Error(oResp.status);
                    }
                    return oResp.json();
                });
        },

        // Clears the model data, table selection and any text / error state left in the input controls
        _resetAll: function () {
            var oModel = this.getView().getModel("stockLot");
            oModel.setProperty("/header", { referenceNo: "", consignee: "", dealerQuotation: "", deliveryAddress: "" });
            oModel.setProperty("/stocks", []);
            oModel.setProperty("/searched", false);
            var oTable = this.byId("stocksTable");
            if (oTable) {
                oTable.removeSelections(true);
            }
            this._clearInputControls();
        },

        // Text typed without picking a value is not in the model, so clear the controls themselves too.
        // Inputs inside the stocks table are skipped: their rows are rebuilt from the model.
        _clearInputControls: function () {
            var oTable = this.byId("stocksTable");
            var aInputs = this.getView().findAggregatedObjects(true, function (oCtrl) {
                if (!oCtrl.isA || !oCtrl.isA("sap.m.InputBase")) {
                    return false;
                }
                var oParent = oCtrl.getParent();
                while (oParent) {
                    if (oParent === oTable) {
                        return false;
                    }
                    oParent = oParent.getParent();
                }
                return true;
            });
            aInputs.forEach(function (oInput) {
                oInput.setValue("");
                oInput.setValueState("None");
                oInput.setValueStateText("");
            });
        },

        // Only fills the dropdown: nothing is selected and no stocks are loaded until the user clicks Search
        _loadReferences: function () {
            var oModel = this.getView().getModel("stockLot");
            this._get(this._getV4Base() + "/StockLotAuctions?$select=referenceNo")
                .then(function (oData) {
                    var oSeen = {};
                    var aRefs = (oData.value || [])
                        .map(function (o) { return o.referenceNo; })
                        .filter(function (s) {
                            if (!s || oSeen[s]) { return false; }
                            oSeen[s] = true;
                            return true;
                        })
                        .map(function (s) { return { key: s, text: s }; });
                    oModel.setProperty("/references", aRefs);
                })
                .catch(function () {
                    MessageToast.show("Unable to load reference numbers");
                });
        },

        _applySearch: function () {
            var oModel = this.getView().getModel("stockLot");
            var sRef = oModel.getProperty("/header/referenceNo");
            if (!sRef) {
                oModel.setProperty("/stocks", []);
                return;
            }
            var pick = function (o, aKeys) {
                for (var i = 0; i < aKeys.length; i++) {
                    if (o[aKeys[i]] !== undefined && o[aKeys[i]] !== null) {
                        return o[aKeys[i]];
                    }
                }
                return "";
            };
            var sFilter = "auction/referenceNo eq '" + String(sRef).replace(/'/g, "''") + "'";
            var sUrl = this._getV4Base() + "/StockLots?$filter=" + encodeURIComponent(sFilter);

            this._get(sUrl)
                .then(function (oData) {
                    console.log("StockLots", oData);
                    var aRows = (oData.value || []).map(function (o) {
                        return {
                            id: pick(o, ["ID"]),
                            ref: sRef,
                            stockLogRef: pick(o, ["stockLogRef", "stock_log_ref", "lotNumber", "referenceNo"]),
                            paperMachine: pick(o, ["paperMachine", "paper_machine", "machine"]),
                            materialCode: pick(o, ["materialNo", "materialCode", "prod_code"]),
                            materialDesc: pick(o, ["description", "materialDesc", "materialDescription"]),
                            packingType: pick(o, ["packingType", "packing_type", "category"]),
                            gsm: pick(o, ["gsm"]),
                            width: pick(o, ["width"]),
                            length: pick(o, ["length"]),
                            rollOD: pick(o, ["roll_od", "rollOD"]),
                            core: pick(o, ["core"]),
                            age: pick(o, ["age"]),
                            netWt: pick(o, ["net_wt", "netWt"]),
                            paymentTerms: pick(o, ["payment_terms", "paymentTerms"]),
                            availableBid: pick(o, ["aval_qty", "availableBid"]),
                            bidPrice: "",
                            bidQty: "",
                            consignee: "",
                            deliveryAddress: "",
                            priceState: "None",
                            qtyState: "None"
                        };
                    });
                    oModel.setProperty("/stocks", aRows);
                    oModel.setProperty("/searched", true);
                })
                .catch(function () {
                    oModel.setProperty("/stocks", []);
                    MessageToast.show("Unable to load stocks");
                });
        },

        // Search: the reference number must be picked from the dropdown first
        onSearch: function () {
            var oModel = this.getView().getModel("stockLot");
            var oRef = this.byId("refSelect");
            var sRef = oModel.getProperty("/header/referenceNo");

            if (!sRef) {
                oRef.setValueState("Error");
                oRef.setValueStateText("Please select a reference number");
                oModel.setProperty("/stocks", []);
                oModel.setProperty("/searched", false);
                MessageToast.show("Please select a reference number to search");
                return;
            }
            oRef.setValueState("None");
            oRef.setValueStateText("");
            this._applySearch();
        },

        // Clears the error as soon as the user picks a reference number
        onRefChange: function (oEvent) {
            var oRef = oEvent.getSource();
            if (oRef.getSelectedKey()) {
                oRef.setValueState("None");
                oRef.setValueStateText("");
            }
        },

        onResetSearch: function () {
            var oModel = this.getView().getModel("stockLot");
            var oRef = this.byId("refSelect");
            oModel.setProperty("/header/referenceNo", "");
            oModel.setProperty("/stocks", []);
            oModel.setProperty("/searched", false);
            if (oRef) {
                oRef.setValue("");
                oRef.setValueState("None");
                oRef.setValueStateText("");
            }
        },

        onConsigneeSuggest: function (oEvent) {
            var sValue = (oEvent.getParameter("suggestValue") || "").trim();
            var oBinding = oEvent.getSource().getBinding("suggestionItems");
            if (oBinding) {
                oBinding.filter(sValue ? [new Filter({
                    filters: [
                        new Filter("key", FilterOperator.StartsWith, sValue),
                        new Filter("name", FilterOperator.StartsWith, sValue)
                    ],
                    and: false
                })] : []);
            }
        },

        onConsigneeValueHelp: function (oEvent) {
            var oInput = oEvent.getSource();
            var oBinding = oInput.getBinding("suggestionItems");
            if (oBinding) {
                oBinding.filter([]);
            }
            oInput.focus();
            setTimeout(function () { oInput.showItems(function () { return true; }); }, 0);
        },

        onQuotationVH: function () {
            MessageToast.show("Dealer Quotation value help - to be implemented");
        },

        onCopyValues: function () {
            var oModel = this.getView().getModel("stockLot");
            var oTable = this.byId("stocksTable");
            var aCtx = oTable.getSelectedContexts();
            if (!aCtx.length) {
                MessageToast.show("Select at least one row");
                return;
            }
            var sConsKey = oModel.getProperty("/header/consignee");
            var sAddrKey = oModel.getProperty("/header/deliveryAddress");
            var oCons = (oModel.getProperty("/consignees") || []).find(function (c) { return c.key === sConsKey; });
            var oAddr = (oModel.getProperty("/addresses") || []).find(function (a) { return a.key === sAddrKey; });
            aCtx.forEach(function (oCtx) {
                if (oCons) { oModel.setProperty("consignee", oCons.text, oCtx); }
                if (oAddr) { oModel.setProperty("deliveryAddress", oAddr.text, oCtx); }
            });
        },

        onDownloadTemplate: function () { MessageToast.show("Download template - to be implemented"); },
        onUpload: function () { MessageToast.show("Upload - to be implemented"); },
        onExport: function () { MessageToast.show("Export - to be implemented"); },

        onReset: function () {
            this._applySearch();
            this.byId("stocksTable").removeSelections(true);
        },

        onSubmit: function () {
            var oModel = this.getView().getModel("stockLot");
            var oTable = this.byId("stocksTable");
            var aCtx = oTable.getSelectedContexts();
            if (!aCtx.length) {
                MessageToast.show("Select at least one row");
                return;
            }
            var bValid = true;
            var aPayload = aCtx.map(function (oCtx) {
                var o = oCtx.getObject();
                var iQty = parseFloat(o.bidQty);
                var iPrice = parseFloat(o.bidPrice);
                var bQtyBad = isNaN(iQty) || iQty <= 0 || iQty > parseFloat(o.availableBid);
                var bPriceBad = isNaN(iPrice) || iPrice <= 0;
                oModel.setProperty("qtyState", bQtyBad ? "Error" : "None", oCtx);
                oModel.setProperty("priceState", bPriceBad ? "Error" : "None", oCtx);
                if (bQtyBad || bPriceBad) { bValid = false; }
                return o;
            });
            if (!bValid) {
                MessageBox.error("Fix highlighted fields. Bid Quantity must be > 0 and <= Available Bid Qty.");
                return;
            }
            console.log("Submit payload", aPayload);
            MessageToast.show("Submit API not integrated yet");
        }
    });
});