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
            this._loadAddresses();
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

        _loadAddresses: function () {
            var oModel = this.getView().getModel("stockLot");
            var sBase = this.getOwnerComponent().getModel("stockLotOdataModel").sServiceUrl
                .replace(/\/odata\/v[24]\/.*$/, "/odata/v4/zdealerportal");
            var aAll = [];

            var pick = function (o, aKeys) {
                for (var i = 0; i < aKeys.length; i++) {
                    if (o[aKeys[i]] !== undefined && o[aKeys[i]] !== null && o[aKeys[i]] !== "") {
                        return String(o[aKeys[i]]).trim();
                    }
                }
                return "";
            };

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

            fnPage(sBase + "/Delivery_AddSet?$filter=" + encodeURIComponent("Account_group eq 'ZDLY'"))
                .then(function () {
                    var oSeen = {};
                    var aAddr = [];
                    aAll.forEach(function (o) {
                        var sKey = pick(o, ["Customer_Id", "Customer", "Kunnr", "ID"]);
                        if (!sKey || oSeen[sKey]) {
                            return;
                        }
                        oSeen[sKey] = true;
                        var sName = pick(o, ["Name", "Name1"]);
                        var sAddress = [
                            pick(o, ["Street", "Address"]),
                            pick(o, ["City"]),
                            pick(o, ["Postal_Code", "Postal_code", "Pincode"])
                        ].filter(Boolean).join(", ");
                        aAddr.push({
                            key: sKey,
                            text: [sKey, sName, sAddress].filter(Boolean).join(" - ")
                        });
                    });
                    oModel.setProperty("/addresses", aAddr);
                })
                .catch(function () {
                    MessageToast.show("Unable to load delivery addresses");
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
            this._get(this._getV4Base() + "/getOpenAuctionReferencesForDealer")
                .catch(function () {
                    return this._get(this._getV4Base() + "/StockLotAuctions?$select=referenceNo");
                }.bind(this))
                .then(function (oData) {
                    var oSeen = {};
                    var aRefs = (oData.value || [])
                        .map(function (o) {
                            return (o && typeof o === "object")
                                ? (o.referenceNo || o.ReferenceNo || o.reference_no)
                                : o;
                        })
                        .filter(function (s) {
                            if (!s || oSeen[s]) { return false; }
                            oSeen[s] = true;
                            return true;
                        })
                        .map(function (s) { return { key: s, text: s }; });
                    oModel.setProperty("/references", aRefs);
                })
                .catch(function () {
                    oModel.setProperty("/references", []);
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

        // Copies the header Consignee / Delivery Address into every selected row
        onCopyValues: function () {
            var oModel = this.getView().getModel("stockLot");
            var oTable = this.byId("stocksTable");
            var aCtx = oTable.getSelectedItems().map(function (oItem) {
                return oItem.getBindingContext("stockLot");
            }).filter(Boolean);
            if (!aCtx.length) {
                MessageToast.show("Select at least one row");
                return;
            }
            var sCons = String(oModel.getProperty("/header/consignee") || "").trim();
            var sAddrKey = String(oModel.getProperty("/header/deliveryAddress") || "").trim();
            var sConsLc = sCons.toLowerCase();

            // Consignee: match on ID, "ID - Name" text or name; otherwise use what the user typed
            var oCons = sCons && (oModel.getProperty("/consignees") || []).find(function (c) {
                return c.key.toLowerCase() === sConsLc
                    || c.text.toLowerCase() === sConsLc
                    || (c.name && c.name.toLowerCase() === sConsLc);
            });
            var sConsText = oCons ? oCons.text : sCons;

            var oAddr = sAddrKey && (oModel.getProperty("/addresses") || []).find(function (a) {
                return a.key === sAddrKey;
            });

            if (!sConsText && !oAddr) {
                MessageToast.show("Enter a Consignee or select a Delivery Address first");
                return;
            }
            aCtx.forEach(function (oCtx) {
                if (sConsText) { oModel.setProperty("consignee", sConsText, oCtx); }
                if (oAddr) { oModel.setProperty("deliveryAddress", oAddr.text, oCtx); }
            });
        },

        onDownloadTemplate: function () { MessageToast.show("Download template - to be implemented"); },

        // Upload: user picks an Excel file, sent as multipart (referenceNo + file)
        onUpload: function () {
            var that = this;
            var oModel = this.getView().getModel("stockLot");
            var sRef = oModel.getProperty("/header/referenceNo");
            if (!sRef) {
                MessageToast.show("Select a reference number first");
                return;
            }

            var oPicker = document.createElement("input");
            oPicker.type = "file";
            oPicker.accept = ".xlsx,.xls";
            oPicker.onchange = function () {
                var oFile = oPicker.files && oPicker.files[0];
                if (!oFile) {
                    return;
                }
                var oForm = new FormData();
                oForm.append("referenceNo", sRef);
                oForm.append("file", oFile, oFile.name);

                var sUrl = that._getV4Base().replace("/odata/v4/stock-lot", "/api/stock-lot") + "/importstocklotbid";

                // No Content-Type header: the browser sets the multipart boundary itself
                fetch(sUrl, { method: "POST", body: oForm, credentials: "include" })
                    .then(function (oResp) {
                        if (!oResp.ok) {
                            return oResp.text().then(function (sText) {
                                var sMsg = "Upload failed (" + oResp.status + ")";
                                try {
                                    var oErr = JSON.parse(sText);
                                    sMsg = (oErr.error && oErr.error.message) || oErr.message || sMsg;
                                } catch (e) { /* non-JSON body */ }
                                throw new Error(sMsg);
                            });
                        }
                        MessageToast.show("Bids uploaded successfully");
                        that._applySearch();
                    })
                    .catch(function (oErr) {
                        MessageBox.error(oErr.message || "Unable to upload stock lot bids");
                    });
            };
            oPicker.click();
        },

        // Export: downloads the Excel returned by exportstocklotbid for the selected reference
        onExport: function () {
            var oModel = this.getView().getModel("stockLot");
            var sRef = oModel.getProperty("/header/referenceNo");
            if (!sRef) {
                MessageToast.show("Select a reference number first");
                return;
            }
            var sUrl = this._getV4Base() + "/exportstocklotbid(referenceNo='" +
                encodeURIComponent(String(sRef).replace(/'/g, "''")) + "')";

            fetch(sUrl, { credentials: "include", cache: "no-store" })
                .then(function (oResp) {
                    if (!oResp.ok) {
                        throw new Error(oResp.status);
                    }
                    var sType = oResp.headers.get("Content-Type") || "";
                    var sDisp = oResp.headers.get("Content-Disposition") || "";
                    var oMatch = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(sDisp);
                    var sName = oMatch ? decodeURIComponent(oMatch[1]) : "StockLotBid_" + sRef + ".xlsx";

                    // Function returned JSON (e.g. base64 content in "value") instead of a raw file
                    if (sType.indexOf("application/json") !== -1) {
                        return oResp.json().then(function (oData) {
                            var sB64 = typeof oData.value === "string" ? oData.value : "";
                            if (!sB64) {
                                throw new Error("Empty export");
                            }
                            var sBin = atob(sB64);
                            var aBytes = new Uint8Array(sBin.length);
                            for (var i = 0; i < sBin.length; i++) {
                                aBytes[i] = sBin.charCodeAt(i);
                            }
                            return { blob: new Blob([aBytes]), name: sName };
                        });
                    }
                    return oResp.blob().then(function (oBlob) {
                        return { blob: oBlob, name: sName };
                    });
                })
                .then(function (oFile) {
                    var sObjUrl = URL.createObjectURL(oFile.blob);
                    var oLink = document.createElement("a");
                    oLink.href = sObjUrl;
                    oLink.download = oFile.name;
                    document.body.appendChild(oLink);
                    oLink.click();
                    document.body.removeChild(oLink);
                    URL.revokeObjectURL(sObjUrl);
                })
                .catch(function () {
                    MessageToast.show("Unable to export stock lot bids");
                });
        },

        // Clears the red state of the row as soon as the user edits a bid field
        onBidEdit: function (oEvent) {
            var oCtx = oEvent.getSource().getBindingContext("stockLot");
            if (!oCtx) { return; }
            var oModel = oCtx.getModel();
            oModel.setProperty("priceState", "None", oCtx);
            oModel.setProperty("qtyState", "None", oCtx);
        },

        onReset: function () {
            this._applySearch();
            this.byId("stocksTable").removeSelections(true);
        },

        onSubmit: function () {
            var oModel = this.getView().getModel("stockLot");
            var oTable = this.byId("stocksTable");
            var aCtx = oTable.getSelectedItems().map(function (oItem) {
                return oItem.getBindingContext("stockLot");
            }).filter(Boolean);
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
            var that = this;
            var sRef = oModel.getProperty("/header/referenceNo");


            // Rows hold "ID - Name" text for display; the backend gets only the ID
            var fnKey = function (s) { return String(s || "").split(" - ")[0].trim(); };

            var oBody = {
                referenceNo: sRef,
                bids: aPayload.map(function (o) {
                    return {
                        stockLotID: o.id,
                        bidPrice: parseFloat(o.bidPrice),
                        bidQty: parseFloat(o.bidQty),
                        deliveryAddress: fnKey(o.deliveryAddress)
                    };
                })
            };

            oTable.setBusy(true);
            fetch(this._getV4Base() + "/submitBid", {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                credentials: "include",
                body: JSON.stringify(oBody)
            })
                .then(function (oResp) {
                    if (!oResp.ok) {
                        return oResp.text().then(function (sText) {
                            var sMsg = "Submit failed (" + oResp.status + ")";
                            try {
                                var oErr = JSON.parse(sText);
                                sMsg = (oErr.error && oErr.error.message) || oErr.message || sMsg;
                            } catch (e) { /* non-JSON body */ }
                            throw new Error(sMsg);
                        });
                    }
                    MessageToast.show("Bids submitted successfully");
                    oTable.removeSelections(true);
                    that._applySearch();
                })
                .catch(function (oErr) {
                    MessageBox.error(oErr.message || "Unable to submit bids");
                })
                .finally(function () {
                    oTable.setBusy(false);
                });
        }
    });
});