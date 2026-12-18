sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend("com.itc.dealerportal.controller.StockLotApplication", {

        onInit: function () {
            this.getView().setModel(new JSONModel({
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

        _onRouteMatched: function () {
            this._resetAll();
            this._loadReferences();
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

        _resetAll: function () {
            var oModel = this.getView().getModel("stockLot");
            oModel.setProperty("/header", { referenceNo: "", consignee: "", dealerQuotation: "", deliveryAddress: "" });
            oModel.setProperty("/stocks", []);
            var oTable = this.byId("stocksTable");
            if (oTable) {
                oTable.removeSelections(true);
            }
        },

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
                    if (aRefs.length) {
                        oModel.setProperty("/header/referenceNo", aRefs[0].key);
                        this._applySearch();
                    }
                }.bind(this))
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
            var sUrl = this._getV4Base() + "/StockLots?$filter=referenceNo eq '" + encodeURIComponent(sRef) + "'";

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
                })
                .catch(function () {
                    oModel.setProperty("/stocks", []);
                    MessageToast.show("Unable to load stocks");
                });
        },

        onSearch: function () {
            this._applySearch();
        },

        onResetSearch: function () {
            var oModel = this.getView().getModel("stockLot");
            oModel.setProperty("/header/referenceNo", "");
            oModel.setProperty("/stocks", []);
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