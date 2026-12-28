sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/thirdparty/jquery"
], function (Controller, JSONModel, MessageToast, MessageBox, Filter, FilterOperator, jQuery) {
    "use strict";

    // first non-empty value among the given keys
    var pick = function (o, aKeys) {
        for (var i = 0; i < aKeys.length; i++) {
            var v = o[aKeys[i]];
            if (v !== undefined && v !== null && v !== "") {
                return v;
            }
        }
        return "";
    };
    var pickText = function (o, aKeys) {
        return String(pick(o, aKeys)).trim();
    };
    // V2 returns decimals as strings ("80.000")
    var pickNum = function (o, aKeys) {
        var v = pick(o, aKeys);
        return v === "" ? "" : parseFloat(v);
    };
    var quote = function (s) {
        return "'" + String(s).replace(/'/g, "''") + "'";
    };
    var errorMessage = function (oError, sFallback) {
        try {
            var vMsg = JSON.parse(oError.responseText).error.message;
            return vMsg.value || vMsg || sFallback;
        } catch (e) {
            return sFallback;
        }
    };
    // Finds a dropdown entry by ID, display text or name
    var findEntry = function (aList, vValue) {
        var sValue = String(vValue || "").trim().toLowerCase();
        return sValue ? aList.find(function (i) {
            return i.key.toLowerCase() === sValue
                || i.text.toLowerCase() === sValue
                || i.name.toLowerCase() === sValue;
        }) : undefined;
    };
    // Most recently changed bid of an expanded lot
    var latestBid = function (oLot) {
        var aBids = (oLot.bids && oLot.bids.results) || [];
        return aBids.slice().sort(function (a, b) {
            return new Date(b.modifiedAt || 0) - new Date(a.modifiedAt || 0);
        })[0];
    };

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

        _onRouteMatched: function () {
            this._resetAll();
            this._loadReferences();
            this._loadConsignees();
            this._loadAddresses();
        },

        // ---- OData V2 helpers ----
        _getStockModel: function () {
            return this.getOwnerComponent().getModel("stockLotOdataModel");
        },

        // Reads every page of an entity set (follows __next)
        _readAll: function (oModel, sPath, mParams) {
            return new Promise(function (resolve, reject) {
                var aAll = [];
                var fnRead = function (mUrlParams) {
                    oModel.read(sPath, {
                        urlParameters: mUrlParams,
                        success: function (oData) {
                            aAll = aAll.concat(oData.results || []);
                            var aNext = oData.__next &&
                                /[?&](\$skiptoken|\$skip)=([^&]+)/.exec(decodeURIComponent(oData.__next));
                            if (aNext) {
                                var mNext = Object.assign({}, mParams);
                                mNext[aNext[1]] = aNext[2];
                                fnRead(mNext);
                            } else {
                                resolve(aAll);
                            }
                        },
                        error: reject
                    });
                };
                fnRead(mParams || {});
            });
        },

        // ---- Dropdown data ----
        _loadConsignees: function () {
            var oModel = this.getView().getModel("stockLot");
            var oDealerModel = this.getOwnerComponent().getServiceModel("zdealerportal");

            this._readAll(oDealerModel, "/ConsigneeSet", { "$filter": "App eq 'S_create'" })
                .then(function (aAll) {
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
            var oDealerModel = this.getOwnerComponent().getServiceModel("zdealerportal");

            this._readAll(oDealerModel, "/Delivery_AddSet", { "$filter": "Account_group eq 'ZDLY'" })
                .then(function (aAll) {
                    var oSeen = {};
                    var aAddr = [];
                    aAll.forEach(function (o) {
                        var sKey = pickText(o, ["Customer_Id", "Customer", "Kunnr", "ID"]);
                        if (!sKey || oSeen[sKey]) {
                            return;
                        }
                        oSeen[sKey] = true;
                        var sName = pickText(o, ["Name", "Name1"]);
                        var sAddress = [
                            pickText(o, ["Street", "Address"]),
                            pickText(o, ["City"]),
                            pickText(o, ["Postal_Code", "Postal_code", "Pincode"])
                        ].filter(Boolean).join(", ");
                        aAddr.push({
                            key: sKey,
                            name: sName,
                            text: [sKey, sName, sAddress].filter(Boolean).join(" - ")
                        });
                    });
                    oModel.setProperty("/addresses", aAddr);
                })
                .catch(function () {
                    MessageToast.show("Unable to load delivery addresses");
                });
        },

        // Only fills the dropdown: stocks load when the user clicks Search
        _loadReferences: function () {
            var oModel = this.getView().getModel("stockLot");

            this._getStockModel().read("/getOpenAuctionReferencesForDealer", {
                success: function (oData) {
                    var vRes = oData.getOpenAuctionReferencesForDealer || oData;
                    var aList = Array.isArray(vRes) ? vRes : (vRes.results || []);
                    var oSeen = {};
                    var aRefs = aList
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
                },
                error: function () {
                    oModel.setProperty("/references", []);
                    MessageToast.show("Unable to load reference numbers");
                }
            });
        },

        // ---- Stocks ----
        _applySearch: function () {
            var oModel = this.getView().getModel("stockLot");
            var sRef = oModel.getProperty("/header/referenceNo");
            if (!sRef) {
                oModel.setProperty("/stocks", []);
                return;
            }

            this._readAll(this._getStockModel(), "/StockLots", {
                "$filter": "auction/referenceNo eq " + quote(sRef),
                "$expand": "bids"
            })
                .then(function (aLots) {
                    var aConsignees = oModel.getProperty("/consignees") || [];
                    var aAddresses = oModel.getProperty("/addresses") || [];

                    var aRows = aLots.map(function (o) {
                        // Values of an already submitted bid (empty if none)
                        var oBid = latestBid(o) || {};
                        var oCons = findEntry(aConsignees, oBid.consignee);
                        var oAddr = findEntry(aAddresses, oBid.deliveryAddress);

                        return {
                            id: o.ID,
                            ref: o.auction_referenceNo,
                            stockLogRef: o.lotNumber,
                            paperMachine: o.machine_code,
                            materialCode: o.materialNo,
                            materialDesc: o.description || o.prod_code,
                            packingType: o.packing_code,
                            gsm: pickNum(o, ["gsm"]),
                            width: pickNum(o, ["width"]),
                            length: pickNum(o, ["length"]),
                            rollOD: o.roll_od,
                            core: o.coreType,
                            age: o.age,
                            netWt: pickNum(o, ["net_wt"]),
                            paymentTerms: o.payment_terms,
                            availableBid: pickNum(o, ["aval_qty"]),
                            bidPrice: pickNum(oBid, ["bidPrice"]),
                            bidQty: pickNum(oBid, ["bidQty"]),
                            consignee: oCons ? oCons.text : pickText(oBid, ["consignee"]),
                            deliveryAddress: oAddr ? oAddr.text : pickText(oBid, ["deliveryAddress"]),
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

        // ---- Reset / search ----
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

        // Text typed without picking a value is not in the model, so clear the controls too.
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

        onSearch: function () {
            var oModel = this.getView().getModel("stockLot");
            var oRef = this.byId("refSelect");

            if (!oModel.getProperty("/header/referenceNo")) {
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

        // Copies the header Consignee / Quotation / Address into every selected row
        onCopyValues: function () {
            var oModel = this.getView().getModel("stockLot");
            var aCtx = this._getSelectedContexts();
            if (!aCtx.length) {
                MessageToast.show("Select at least one row");
                return;
            }
            var sCons = String(oModel.getProperty("/header/consignee") || "").trim();
            var sAddrKey = String(oModel.getProperty("/header/deliveryAddress") || "").trim();

            var oCons = findEntry(oModel.getProperty("/consignees") || [], sCons);
            var sConsText = oCons ? oCons.text : sCons;
            var oAddr = findEntry(oModel.getProperty("/addresses") || [], sAddrKey);

            var sQuote = String(oModel.getProperty("/header/dealerQuotation") || "").trim();
            var fQuote = Number(sQuote);

            if (sQuote && !(fQuote > 0 && isFinite(fQuote))) {
                MessageToast.show("Dealer Quotation must be a number greater than 0");
                return;
            }
            if (!sConsText && !oAddr && !sQuote) {
                MessageToast.show("Enter a Consignee, Dealer Quotation or Delivery Address first");
                return;
            }
            aCtx.forEach(function (oCtx) {
                if (sConsText) { oModel.setProperty("consignee", sConsText, oCtx); }
                if (oAddr) { oModel.setProperty("deliveryAddress", oAddr.text, oCtx); }
                if (sQuote) {
                    var bTooHigh = fQuote > parseFloat(oCtx.getProperty("availableBid"));
                    oModel.setProperty("bidQty", sQuote, oCtx);
                    oModel.setProperty("qtyState", bTooHigh ? "Error" : "None", oCtx);
                }
            });
        },

        _getSelectedContexts: function () {
            return this.byId("stocksTable").getSelectedItems().map(function (oItem) {
                return oItem.getBindingContext("stockLot");
            }).filter(Boolean);
        },

        // ---- Upload: multipart file to a custom REST endpoint (not OData) ----
        onUpload: function () {
            var that = this;
            var sRef = this.getView().getModel("stockLot").getProperty("/header/referenceNo");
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

                var sUrl = that._getStockModel().sServiceUrl
                    .replace(/\/odata\/v[24]\/stock-lot\/?$/, "/api/stock-lot") + "/importstocklotbid";

                jQuery.ajax({
                    url: sUrl,
                    method: "POST",
                    headers: that.getOwnerComponent().getErpHeaders(),
                    data: oForm,
                    processData: false,
                    contentType: false
                }).done(function () {
                    MessageToast.show("Bids uploaded successfully");
                    that._applySearch();
                }).fail(function (oXhr) {
                    var oErr = oXhr.responseJSON || {};
                    MessageBox.error((oErr.error && oErr.error.message) || oErr.message
                        || "Upload failed (" + oXhr.status + ")");
                });
            };
            oPicker.click();
        },

        // ---- Export: file download (ODataModel cannot return a binary file) ----
        onExport: function () {
            var sRef = this.getView().getModel("stockLot").getProperty("/header/referenceNo");
            if (!sRef) {
                MessageToast.show("Select a reference number first");
                return;
            }
            var sUrl = this._getStockModel().sServiceUrl.replace(/\/$/, "") +
                "/exportstocklotbid?referenceNo=" + encodeURIComponent(quote(sRef));

            jQuery.ajax({
                url: sUrl,
                method: "GET",
                headers: this.getOwnerComponent().getErpHeaders(),
                cache: false,
                xhrFields: { responseType: "blob" }
            }).done(function (oBlob, sStatus, oXhr) {
                var sType = oXhr.getResponseHeader("Content-Type") || "";
                var sDisp = oXhr.getResponseHeader("Content-Disposition") || "";
                var oMatch = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(sDisp);
                var sName = oMatch ? decodeURIComponent(oMatch[1]) : "StockLotBid_" + sRef + ".xlsx";

                var fnSave = function (oFile) {
                    var sObjUrl = URL.createObjectURL(oFile);
                    var oLink = document.createElement("a");
                    oLink.href = sObjUrl;
                    oLink.download = sName;
                    document.body.appendChild(oLink);
                    oLink.click();
                    document.body.removeChild(oLink);
                    URL.revokeObjectURL(sObjUrl);
                };

                if (sType.indexOf("application/json") === -1) {
                    fnSave(oBlob);
                    return;
                }

                // JSON response: the file is base64 inside the V2 "d" wrapper
                oBlob.text().then(function (sText) {
                    var oData = JSON.parse(sText);
                    var vRes = oData.d || oData;
                    var sB64 = vRes.exportstocklotbid || vRes.value;
                    var sBin = atob(sB64);
                    var aBytes = new Uint8Array(sBin.length);
                    for (var i = 0; i < sBin.length; i++) {
                        aBytes[i] = sBin.charCodeAt(i);
                    }
                    fnSave(new Blob([aBytes]));
                }).catch(function () {
                    MessageToast.show("Unable to export stock lot bids");
                });
            }).fail(function () {
                MessageToast.show("Unable to export stock lot bids");
            });
        },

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

        // ---- Submit ----
        onSubmit: function () {
            var that = this;
            var oModel = this.getView().getModel("stockLot");
            var oTable = this.byId("stocksTable");
            var aCtx = this._getSelectedContexts();
            if (!aCtx.length) {
                MessageToast.show("Select at least one row");
                return;
            }
            var bValid = true;
            var aPayload = aCtx.map(function (oCtx) {
                var o = oCtx.getObject();
                var fQty = parseFloat(o.bidQty);
                var fPrice = parseFloat(o.bidPrice);
                var bQtyBad = isNaN(fQty) || fQty <= 0 || fQty > parseFloat(o.availableBid);
                var bPriceBad = isNaN(fPrice) || fPrice <= 0;
                oModel.setProperty("qtyState", bQtyBad ? "Error" : "None", oCtx);
                oModel.setProperty("priceState", bPriceBad ? "Error" : "None", oCtx);
                if (bQtyBad || bPriceBad) { bValid = false; }
                return o;
            });
            if (!bValid) {
                MessageBox.error("Fix highlighted fields. Bid Quantity must be > 0 and <= Available Bid Qty.");
                return;
            }

            // Rows hold display text (or what was typed); the backend gets the name
            var fnName = function (sValue, aList) {
                var oItem = findEntry(aList, sValue);
                return oItem ? oItem.name : String(sValue || "").trim();
            };
            var aConsignees = oModel.getProperty("/consignees") || [];
            var aAddresses = oModel.getProperty("/addresses") || [];

            var oBody = {
                referenceNo: oModel.getProperty("/header/referenceNo"),
                bids: aPayload.map(function (o) {
                    return {
                        stockLotID: o.id,
                        bidPrice: parseFloat(o.bidPrice),
                        bidQty: parseFloat(o.bidQty),
                        deliveryAddress: fnName(o.deliveryAddress, aAddresses),
                        consignee: fnName(o.consignee, aConsignees)
                    };
                })
            };

            oTable.setBusy(true);
            // create() sends a JSON body; callFunction() cannot send an array of bids
            this._getStockModel().create("/submitBid", oBody, {
                success: function () {
                    oTable.setBusy(false);
                    MessageToast.show("Bids submitted successfully");
                    oTable.removeSelections(true);
                    // Reload so the rows show the saved bid values
                    that._applySearch();
                },
                error: function (oError) {
                    oTable.setBusy(false);
                    MessageBox.error(errorMessage(oError, "Unable to submit bids"));
                }
            });
        }
    });
});