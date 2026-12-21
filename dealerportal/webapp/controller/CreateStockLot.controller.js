sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/BusyIndicator"
], (BaseController, Device, MessageToast, MessageBox, BusyIndicator) => {
    "use strict";

    // max unselected dealers rendered in the dropdown at once
    const DEALER_LIMIT = 100;

    return BaseController.extend("com.itc.dealerportal.controller.CreateStockLot", {
        _oFile: null,

        onInit: function () {
            this.getView().setModel(new sap.ui.model.json.JSONModel({
                stockType: "",
                plant: "",
                invitedDealers: [
                    { customerId: "1", customerName: "ABC" }
                ]
            }), "form");

            // UI-only model: plants, dealers and stock types come from the API
            var oUiModel = new sap.ui.model.json.JSONModel({
                startDate: null,
                plants: [],
                stockTypes: [],
                dealers: [],        // all dealers
                dealerOptions: [],  // dealers shown in the dropdown
                selectedDealers: []
            });
            // JSONModel list bindings show only 100 entries by default
            oUiModel.setSizeLimit(100000);
            this.getView().setModel(oUiModel, "ui");

            this._loadPlants();
            this._loadDealers();
            this._loadStockTypes();

            var oMCB = this.byId("dealersMCB");
            // match anywhere in "name (id)"
            oMCB.setFilterFunction(function (sValue, oItem) {
                return oItem.getText().toLowerCase().indexOf(sValue.toLowerCase()) !== -1;
            });
            // true = run before the control's own input handler, so it filters the new options
            oMCB.addDelegate({
                oninput: function (oEvent) {
                    this._updateDealerOptions(oEvent.target.value);
                }
            }, true, this);

            // Clear a field's error as soon as the user fixes it
            this.getView().getModel("form").attachPropertyChange(function (oEvent) {
                var sPath = oEvent.getParameter("path");
                if (sPath === "/plant") {
                    this._clearState("plantSelect");
                } else if (sPath === "/stockType") {
                    this._clearState("stockTypeSelect");
                }
            }, this);
            this.getView().getModel("ui").attachPropertyChange(function (oEvent) {
                if (oEvent.getParameter("path") === "/selectedDealers") {
                    this._clearState("dealersMCB");
                }
            }, this);
            var oStartDP = this.byId("startDP");
            if (oStartDP && oStartDP.attachChange) {
                oStartDP.attachChange(function () {
                    this._clearState("startDP");
                }, this);
            }
            var oEndDP = this.byId("endDP");
            if (oEndDP && oEndDP.attachChange) {
                oEndDP.attachChange(function () {
                    this._clearState("endDP");
                }, this);
            }

            this.getOwnerComponent().getRouter()
                .getRoute("RouteCreateStockLot")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        // Runs every time this page is navigated to: start with an empty form
        _onRouteMatched: function () {
            this._resetForm();
        },

        _loadPlants: function () {
            var oUiModel = this.getView().getModel("ui");
            var oDataModel = this.getOwnerComponent().getModel("customerOdataModel");

            oDataModel.read("/Plants", {
                success: function (oData) {
                    var aPlants = (oData.results || []).map(function (oPlant) {
                        return {
                            key: oPlant.Plant_ID,
                            text: oPlant.Plant_ID + " - " + oPlant.Name
                        };
                    });
                    oUiModel.setProperty("/plants", aPlants);
                },
                error: function () {
                    MessageToast.show("Unable to load plants");
                }
            });
        },

        _loadDealers: function () {
            var oUiModel = this.getView().getModel("ui");
            var oDataModel = this.getOwnerComponent().getModel("customerOdataModel");
            var aAll = [];
            var iPageSize = 1000;

            // Keep reading pages until the server returns no more rows
            // (skip by the actual rows received, so a lower server-side cap still works)
            var fnLoadPage = function (iSkip) {
                oDataModel.read("/Customers", {
                    urlParameters: {
                        "$top": iPageSize,
                        "$skip": iSkip
                    },
                    success: function (oData) {
                        var aPage = oData.results || [];
                        if (aPage.length) {
                            aAll = aAll.concat(aPage);
                            fnLoadPage(iSkip + aPage.length);
                            return;
                        }
                        // keep only the two fields the API expects in invitedDealers (drops __metadata)
                        var aDealers = aAll.map(function (oCust) {
                            return {
                                customerId: (oCust.Customer_ID || "").trim(),
                                customerName: oCust.Customer_Name
                            };
                        });
                        oUiModel.setProperty("/dealers", aDealers);
                        oUiModel.setProperty("/dealerOptions", aDealers.slice(0, DEALER_LIMIT));
                    },
                    error: function (oError) {
                        console.error("Dealer page failed at skip", iSkip, oError);
                        MessageToast.show("Unable to load dealers");
                    }
                });
            };

            fnLoadPage(0);
        },

        _loadStockTypes: function () {
            var oUiModel = this.getView().getModel("ui");
            var oDataModel = this.getOwnerComponent().getModel("stockLotOdataModel");

            oDataModel.read("/StockLotTypes", {
                success: function (oData) {
                    oUiModel.setProperty("/stockTypes", (oData.results || []).map(function (oType) {
                        return { key: oType.code, text: oType.name };
                    }));
                },
                error: function () {
                    MessageToast.show("Unable to load stock types");
                }
            });
        },

        // Dropdown options = selected dealers first, then up to DEALER_LIMIT matches
        _updateDealerOptions: function (sValue) {
            var oUi = this.getView().getModel("ui");
            var oMCB = this.byId("dealersMCB");
            var aKeys = (oUi.getProperty("/selectedDealers") || []).slice();
            var sQuery = (sValue || "").toLowerCase();
            var aSelected = [];
            var aMatches = [];

            oUi.getProperty("/dealers").forEach(function (d) {
                if (aKeys.indexOf(d.customerId) !== -1) {
                    aSelected.push(d);
                } else if (aMatches.length < DEALER_LIMIT &&
                    (d.customerName + " (" + d.customerId + ")").toLowerCase().indexOf(sQuery) !== -1) {
                    aMatches.push(d);
                }
            });

            oUi.setProperty("/dealerOptions", aSelected.concat(aMatches));
            // re-apply so the ticks follow the reordered items
            oMCB.setSelectedKeys([]);
            oMCB.setSelectedKeys(aKeys);
        },

        onFileChange: function (oEvent) {
            var aFiles = oEvent.getParameter("files");
            this._oFile = aFiles && aFiles.length ? aFiles[0] : null;
            if (this._oFile) {
                this._clearState("fileUploader");
            }
        },

        onFileTypeMismatch: function () {
            this._oFile = null;
            MessageToast.show("Only .xls / .xlsx files are allowed");
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteStockLotDashboard");
        },

        onDownloadTemplate: function () {
            var sBase = this.getOwnerComponent().getModel("stockLotOdataModel").sServiceUrl
                .replace("/odata/v2", "/odata/v4").replace(/\/$/, "");
            var sUrl = sBase + "/downloadStockLotUploadTemplate";
            var sFileName = "Stock_Lot_Upload_Template.xlsx";
            var sMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

            BusyIndicator.show(0);

            fetch(sUrl, {
                headers: { Accept: "application/json, application/octet-stream, */*" },
                credentials: "include",
                cache: "no-store"
            })
                .then((oResp) => {
                    if (!oResp.ok) {
                        throw new Error(oResp.status);
                    }
                    var aName = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(oResp.headers.get("Content-Disposition") || "");
                    if (aName) {
                        sFileName = decodeURIComponent(aName[1]);
                    }
                    if ((oResp.headers.get("Content-Type") || "").indexOf("json") !== -1) {
                        // base64 file inside a JSON body
                        return oResp.json().then((oData) => {
                            var vFile = typeof oData === "string"
                                ? oData
                                : (oData.value || oData.file || oData.content || oData.fileContent || oData.base64);
                            if (oData && oData.fileName) {
                                sFileName = oData.fileName;
                            }
                            if (typeof vFile !== "string" || !vFile) {
                                throw new Error("empty response");
                            }
                            return this._base64ToBlob(vFile, sMime);
                        });
                    }
                    return oResp.blob();
                })
                .then((oBlob) => {
                    this._saveBlob(oBlob, sFileName);
                    BusyIndicator.hide();
                })
                .catch((oErr) => {
                    BusyIndicator.hide();
                    MessageToast.show("Unable to download template: " + oErr.message);
                });
        },

        _base64ToBlob: function (sBase64, sMime) {
            var sBin = atob(sBase64.replace(/^data:.*?;base64,/, ""));
            var aBytes = new Uint8Array(sBin.length);
            for (var i = 0; i < sBin.length; i++) {
                aBytes[i] = sBin.charCodeAt(i);
            }
            return new Blob([aBytes], { type: sMime });
        },

        _saveBlob: function (oBlob, sFileName) {
            var sObjUrl = URL.createObjectURL(oBlob);
            var oLink = document.createElement("a");
            oLink.href = sObjUrl;
            oLink.download = sFileName;
            document.body.appendChild(oLink);
            oLink.click();
            document.body.removeChild(oLink);
            URL.revokeObjectURL(sObjUrl);
        },

        // ---- Reset: clears every field on the form ----
        onResetPress: function () {
            this._resetForm();
            MessageToast.show("Form has been reset");
        },

        // ---- Validation helpers ----
        _setError: function (sId, sText) {
            var oCtrl = this.byId(sId);
            if (oCtrl && oCtrl.setValueState) {
                oCtrl.setValueState("Error");
                oCtrl.setValueStateText(sText);
            }
        },

        _clearState: function (sId) {
            var oCtrl = this.byId(sId);
            if (oCtrl && oCtrl.setValueState) {
                oCtrl.setValueState("None");
                oCtrl.setValueStateText("");
            }
        },

        _clearAllStates: function () {
            ["fileUploader", "stockTypeSelect", "plantSelect", "dealersMCB", "startDP", "endDP"]
                .forEach(this._clearState, this);
        },

        // Validates every mandatory field, marks each missing one in red. Returns true if all are filled.
        _validateForm: function () {
            var oView = this.getView();
            var oForm = oView.getModel("form");
            var oUi = oView.getModel("ui");
            var bValid = true;

            this._clearAllStates();

            if (!this._oFile) {
                this._setError("fileUploader", "Please select an Excel file");
                bValid = false;
            }
            if (!oForm.getProperty("/stockType")) {
                this._setError("stockTypeSelect", "Please select a stock type");
                bValid = false;
            }
            if (!oForm.getProperty("/plant")) {
                this._setError("plantSelect", "Please select a plant");
                bValid = false;
            }
            if (!(oUi.getProperty("/selectedDealers") || []).length) {
                this._setError("dealersMCB", "Please select at least one eligible dealer");
                bValid = false;
            }

            var dStart = oView.byId("startDP").getDateValue();
            var dEnd = oView.byId("endDP").getDateValue();
            if (!dStart) {
                this._setError("startDP", "Please select start date & time");
                bValid = false;
            }
            if (!dEnd) {
                this._setError("endDP", "Please select validity end date & time");
                bValid = false;
            } else if (dStart && dEnd <= dStart) {
                this._setError("endDP", "End date & time must be after start date & time");
                bValid = false;
            }

            return bValid;
        },

        // ---- Submit for Bidding: validate -> confirm popup -> API -> navigate + toast ----
        onSubmitPress: function () {
            if (!this._validateForm()) {
                MessageToast.show("Please fill all the mandatory fields");
                return;
            }

            MessageBox.confirm("Are you sure you want to submit?", {
                title: "Confirm",
                actions: ["Confirm", "Cancel"],
                emphasizedAction: "Confirm",
                onClose: function (sAction) {
                    if (sAction === "Confirm") {
                        this._submitForBidding();
                    }
                }.bind(this)
            });
        },

        _readFileAsBase64: function (oFile) {
            return new Promise(function (resolve, reject) {
                var oReader = new FileReader();
                oReader.onload = function () {
                    resolve(oReader.result.split(",")[1]);
                };
                oReader.onerror = reject;
                oReader.readAsDataURL(oFile);
            });
        },

        _submitForBidding: function () {
            var oView = this.getView();
            var oForm = oView.getModel("form");
            var oUi = oView.getModel("ui");
            var oModel = this.getOwnerComponent().getModel("stockLotOdataModel");

            var aSelectedKeys = oUi.getProperty("/selectedDealers");
            var aInvitedDealers = oUi.getProperty("/dealers").filter(function (d) {
                return aSelectedKeys.indexOf(d.customerId) !== -1;
            });

            BusyIndicator.show(0);

            this._readFileAsBase64(this._oFile).then(function (sBase64) {
                var oPayload = {
                    fileName: this._oFile.name,
                    file: sBase64,
                    stockType: oForm.getProperty("/stockType"),
                    plant: oForm.getProperty("/plant"),
                    invitedDealers: aInvitedDealers,
                    startDateTime: oView.byId("startDP").getDateValue().toISOString(),
                    validityEndDateTime: oView.byId("endDP").getDateValue().toISOString()
                };

                oModel.create("/uploadStockLot", oPayload, {
                    success: function (oData) {
                        BusyIndicator.hide();
                        var oRes = (oData && oData.uploadStockLot) || oData || {};

                        if (oRes.status === "VALIDATION_FAILED" || oRes.rejectedRows > 0) {
                            MessageBox.error(
                                (oRes.message || "Validation failed") +
                                "\nRejected rows: " + oRes.rejectedRows + " of " + oRes.totalRows +
                                "\nBatch ID: " + oRes.uploadBatchID
                            );
                            return;
                        }
                        var sLotNo = oRes.referenceNo || oRes.lotNumber || oRes.lotId || oRes.lotNo;
                        var sMsg = sLotNo
                            ? "Your Lot/Reference number " + sLotNo + " has been successfully created."
                            : "Your stock lot has been successfully created.";

                        this._resetForm();

                        this.getOwnerComponent().getRouter().navTo("RouteStockLotDashboard");
                        MessageToast.show(sMsg, { duration: 4000, width: "30em" });
                    }.bind(this),
                    error: function (oXhr) {
                        BusyIndicator.hide();
                        MessageBox.error("Submission failed: " + this._getErrorMessage(oXhr));
                    }.bind(this)
                });
            }.bind(this)).catch(function () {
                BusyIndicator.hide();
                MessageBox.error("Unable to read the selected file");
            });
        },

        _toUtcMidnightISO: function (oDate) {
            return new Date(Date.UTC(
                oDate.getFullYear(),
                oDate.getMonth(),
                oDate.getDate()
            )).toISOString(); // e.g. 2026-12-09T00:00:00.000Z
        },

        _getErrorMessage: function (oXhr) {
            try {
                var oBody = JSON.parse(oXhr.responseText);
                return (oBody.error && oBody.error.message) || oBody.message || oXhr.statusText;
            } catch (e) {
                return oXhr.responseText || oXhr.statusText || "Unknown error";
            }
        },

        // Resets every input back to its initial state (used by Reset and after a successful submit)
        _resetForm: function () {
            var oView = this.getView();
            var oForm = oView.getModel("form");
            var oUi = oView.getModel("ui");

            // file
            this._oFile = null;
            oView.byId("fileUploader").clear();

            // bound fields: reset through the models
            oForm.setProperty("/plant", "");
            oForm.setProperty("/stockType", "");
            oUi.setProperty("/selectedDealers", []);
            this._updateDealerOptions("");
            oUi.setProperty("/startDate", null);
            oView.byId("startDP").setValue("");

            // end date is not bound
            oView.byId("endDP").setValue("");

            // clear any typed text left in the combo boxes
            oView.byId("plantSelect").setValue("");
            oView.byId("stockTypeSelect").setValue("");
            oView.byId("dealersMCB").setValue("");

            // remove any validation errors left from a previous attempt
            this._clearAllStates();
        }
    });
});