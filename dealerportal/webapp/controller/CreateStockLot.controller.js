sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "com/itc/dealerportal/utils/service/CustomerValueHelp",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/BusyIndicator",
    "sap/ui/model/json/JSONModel"
], (BaseController, CustomerValueHelp, MessageToast, MessageBox, BusyIndicator, JSONModel) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.CreateStockLot", {
        _oFile: null,

        onInit: function () {
            this.getView().setModel(new JSONModel({ stockType: "", plant: "" }), "form");

            var oUiModel = new JSONModel({ startDate: null, plants: [], stockTypes: [] });
            oUiModel.setSizeLimit(10000);
            this.getView().setModel(oUiModel, "ui");

            this._loadPlants();
            this._loadStockTypes();

            // Clear a field's error as soon as the user fixes it
            this.getView().getModel("form").attachPropertyChange(function (oEvent) {
                var sPath = oEvent.getParameter("path");
                if (sPath === "/plant") {
                    this._clearState("plantSelect");
                } else if (sPath === "/stockType") {
                    this._clearState("stockTypeSelect");
                }
            }, this);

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

            this.getOwnerComponent().getModel("customerOdataModel").read("/Plants", {
                success: function (oData) {
                    oUiModel.setProperty("/plants", (oData.results || []).map(function (oPlant) {
                        return { key: oPlant.Plant_ID, text: oPlant.Plant_ID + " - " + oPlant.Name };
                    }));
                },
                error: function () {
                    MessageToast.show("Unable to load plants");
                }
            });
        },

        _loadStockTypes: function () {
            var oUiModel = this.getView().getModel("ui");

            this.getOwnerComponent().getModel("stockLotOdataModel").read("/StockLotTypes", {
                success: function (oData) {
                    oUiModel.setProperty("/stockTypes", (oData.results || []).map(function (oType) {
                        return { key: oType.code, text: oType.code + " - " + oType.name };
                    }));
                },
                error: function () {
                    MessageToast.show("Unable to load stock types");
                }
            });
        },

        // ---- Dealers (shared customer value help) ----
        onDealerValueHelp: function () {
            CustomerValueHelp.open(this.getView(), this.byId("dealersMCB"), {
                multiSelect: true,
                onChange: function () {
                    this._clearState("dealersMCB");
                    this._showDealerCount();
                }.bind(this)
            });
        },

        onDealerTokenUpdate: function () {
            this._clearState("dealersMCB");
            // tokenUpdate fires before the token is actually removed
            setTimeout(this._showDealerCount.bind(this), 0);
        },

        // Shows "3 Dealers" in the field (the tokens are hidden by CSS)
        _showDealerCount: function () {
            var oInput = this.byId("dealersMCB");
            var iCount = oInput.getTokens().length;
            oInput.setValue(iCount ? iCount + (iCount === 1 ? " Dealer" : " Dealers") : "");
        },

        onDateChange: function (oEvent) {
            oEvent.getSource().setValueState("None");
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
            BusyIndicator.show(0);

            this.getOwnerComponent().getModel("stockLotOdataModel").read("/downloadStockLotUploadTemplate", {
                success: function (oData) {
                    BusyIndicator.hide();
                    var vFile = (oData && oData.downloadStockLotUploadTemplate) || oData;
                    var sName = (vFile && vFile.fileName) || "Stock_Lot_Upload_Template.xlsx";
                    if (vFile && typeof vFile !== "string") {
                        vFile = vFile.value || vFile.file || vFile.content || vFile.fileContent || vFile.base64;
                    }
                    if (typeof vFile !== "string" || !vFile) {
                        MessageToast.show("Unable to download template: empty response");
                        return;
                    }
                    this._saveBase64(vFile, sName);
                }.bind(this),
                error: function (oError) {
                    BusyIndicator.hide();
                    MessageBox.error("Unable to download template: " + this._getErrorMessage(oError));
                }.bind(this)
            });
        },

        _saveBase64: function (sBase64, sFileName) {
            // accepts plain and URL-safe base64
            var sBin = atob(sBase64.replace(/^data:.*?;base64,/, "").replace(/-/g, "+").replace(/_/g, "/"));
            var aBytes = new Uint8Array(sBin.length);
            for (var i = 0; i < sBin.length; i++) {
                aBytes[i] = sBin.charCodeAt(i);
            }
            var sUrl = URL.createObjectURL(new Blob([aBytes], {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            }));
            var oLink = document.createElement("a");
            oLink.href = sUrl;
            oLink.download = sFileName;
            document.body.appendChild(oLink);
            oLink.click();
            document.body.removeChild(oLink);
            URL.revokeObjectURL(sUrl);
        },

        // ---- Reset ----
        onResetPress: function () {
            this._resetForm();
            MessageToast.show("Form has been reset");
        },

        // ---- Validation helpers ----
        _setError: function (sId, sText) {
            var oCtrl = this.byId(sId);
            oCtrl.setValueState("Error");
            oCtrl.setValueStateText(sText);
        },

        _clearState: function (sId) {
            var oCtrl = this.byId(sId);
            oCtrl.setValueState("None");
            oCtrl.setValueStateText("");
        },

        _clearAllStates: function () {
            ["fileUploader", "stockTypeSelect", "plantSelect", "dealersMCB", "startDP", "endDP"]
                .forEach(this._clearState, this);
        },

        _validateForm: function () {
            var oForm = this.getView().getModel("form");
            var bValid = true;
            var fnFail = function (sId, sText) {
                this._setError(sId, sText);
                bValid = false;
            }.bind(this);

            this._clearAllStates();

            if (!this._oFile) {
                fnFail("fileUploader", "Please select an Excel file");
            }
            if (!oForm.getProperty("/stockType")) {
                fnFail("stockTypeSelect", "Please select a stock type");
            }
            if (!oForm.getProperty("/plant")) {
                fnFail("plantSelect", "Please select a plant");
            }
            if (!this.byId("dealersMCB").getTokens().length) {
                fnFail("dealersMCB", "Please select at least one eligible dealer");
            }

            var dStart = this.byId("startDP").getDateValue();
            var dEnd = this.byId("endDP").getDateValue();
            if (!dStart) {
                fnFail("startDP", "Please select start date & time");
            }
            if (!dEnd) {
                fnFail("endDP", "Please select validity end date & time");
            } else if (dStart && dEnd <= dStart) {
                fnFail("endDP", "End date & time must be after start date & time");
            }

            return bValid;
        },

        // ---- Submit: validate -> confirm -> API -> navigate ----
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
            var oForm = this.getView().getModel("form");
            var oModel = this.getOwnerComponent().getModel("stockLotOdataModel");

            BusyIndicator.show(0);

            this._readFileAsBase64(this._oFile).then(function (sBase64) {
                var oPayload = {
                    fileName: this._oFile.name,
                    file: sBase64,
                    stockType: oForm.getProperty("/stockType"),
                    plant: oForm.getProperty("/plant"),
                    invitedDealers: CustomerValueHelp.getCustomers(this.byId("dealersMCB")),
                    startDateTime: this.byId("startDP").getDateValue().toISOString(),
                    validityEndDateTime: this.byId("endDP").getDateValue().toISOString()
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
                    error: function (oError) {
                        BusyIndicator.hide();
                        MessageBox.error("Submission failed: " + this._getErrorMessage(oError));
                    }.bind(this)
                });
            }.bind(this)).catch(function () {
                BusyIndicator.hide();
                MessageBox.error("Unable to read the selected file");
            });
        },

        _getErrorMessage: function (oError) {
            try {
                var oBody = JSON.parse(oError.responseText);
                var vMsg = (oBody.error && oBody.error.message) || oBody.message;
                return (vMsg && vMsg.value) || vMsg || oError.statusText;
            } catch (e) {
                return oError.responseText || oError.statusText || "Unknown error";
            }
        },

        _resetForm: function () {
            var oForm = this.getView().getModel("form");

            this._oFile = null;
            this.byId("fileUploader").clear();

            oForm.setProperty("/plant", "");
            oForm.setProperty("/stockType", "");
            this.getView().getModel("ui").setProperty("/startDate", null);

            this.byId("dealersMCB").removeAllTokens();
            ["startDP", "endDP", "plantSelect", "stockTypeSelect", "dealersMCB"].forEach(function (sId) {
                this.byId(sId).setValue("");
            }, this);

            this._clearAllStates();
        }
    });
});