sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "com/itc/dealerportal/utils/service/CustomerValueHelp",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/BusyIndicator",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageStrip",
    "sap/m/VBox"
], (BaseController, CustomerValueHelp, MessageToast, MessageBox, BusyIndicator, JSONModel, MessageStrip, VBox) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.CreateStockLot", {
        _oFile: null,

        onInit: function () {
            this.getView().setModel(new JSONModel({ stockType: "", plant: "" }), "form");

            var oUiModel = new JSONModel({ startDate: null, plants: [], stockTypes: [] });
            oUiModel.setSizeLimit(10000);
            this.getView().setModel(oUiModel, "ui");

            this.getView().setModel(new JSONModel({ result: null, rows: [] }), "preview");

            // Error popups stacked at the bottom left
            this._oErrorStack = new VBox().addStyleClass("dpErrorStack");
            this._oErrorHost = document.createElement("div");
            document.body.appendChild(this._oErrorHost);
            this._oErrorStack.placeAt(this._oErrorHost);

            // Clear a field's error as soon as the user fixes it
            this.getView().getModel("form").attachPropertyChange(function (oEvent) {
                var sPath = oEvent.getParameter("path");
                this._clearPreview();
                if (sPath === "/plant") {
                    this._clearState("plantSelect");
                } else if (sPath === "/stockType") {
                    this._clearState("stockTypeSelect");
                }
            }, this);

            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteCreateStockLot")
                .attachPatternMatched(this._onRouteMatched, this);

            // The popups live outside the view, so remove them when leaving the page
            oRouter.attachRouteMatched(function (oEvent) {
                if (oEvent.getParameter("name") !== "RouteCreateStockLot") {
                    this._oErrorStack.destroyItems();
                }
            }, this);
        },

        onExit: function () {
            this._oErrorStack.destroy();
            this._oErrorHost.remove();
        },

        // Runs every time this page is navigated to: start with an empty form
        _onRouteMatched: function () {
            this._resetForm();
            this._loadPlants();
            this._loadStockTypes();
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
            this._clearPreview();
        },

        onFileChange: function (oEvent) {
            var aFiles = oEvent.getParameter("files");
            this._clearPreview();
            this._oFile = aFiles && aFiles.length ? aFiles[0] : null;
            if (this._oFile) {
                this._clearState("fileUploader");
            }
        },

        onFileTypeMismatch: function () {
            this._oFile = null;
            this._clearPreview();
            MessageToast.show("Only .xls / .xlsx files are allowed");
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteStockLotDashboard");
        },

        onDownloadTemplate: function () {
            var sUrl = this.getOwnerComponent().getModel("stockLotOdataModel").sServiceUrl
                .replace(/\/odata\/v[24]\/stock-lot\/?$/, "/api/stock-lot") + "/downloadStockLotUploadTemplate";
            var mHeaders = this.getOwnerComponent().getErpHeaders();
            var fnFail = function (sReason) {
                MessageBox.error("Unable to download template: " + sReason);
            };
            var oXhr = new XMLHttpRequest();

            oXhr.open("GET", sUrl);
            oXhr.responseType = "blob";
            Object.keys(mHeaders).forEach(function (sKey) {
                oXhr.setRequestHeader(sKey, mHeaders[sKey]);
            });

            oXhr.onload = function () {
                BusyIndicator.hide();
                if (oXhr.status < 200 || oXhr.status >= 300) {
                    fnFail("HTTP " + oXhr.status);
                    return;
                }

                var sType = oXhr.getResponseHeader("Content-Type") || "";
                var sDisp = oXhr.getResponseHeader("Content-Disposition") || "";
                var oMatch = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(sDisp);
                var sName = oMatch ? decodeURIComponent(oMatch[1]) : "Stock_Lot_Upload_Template.xlsx";

                // Binary file response
                if (sType.indexOf("application/json") === -1) {
                    this._saveBlob(oXhr.response, sName);
                    return;
                }

                // JSON response with a base64 file
                oXhr.response.text().then(function (sText) {
                    var oData = JSON.parse(sText);
                    var vFile = oData.d || oData;
                    vFile = vFile.downloadStockLotUploadTemplate || vFile;
                    var sFileName = vFile.fileName || sName;
                    if (typeof vFile !== "string") {
                        vFile = vFile.value || vFile.file || vFile.content || vFile.fileContent || vFile.base64;
                    }
                    this._saveBase64(vFile, sFileName);
                }.bind(this)).catch(function () {
                    fnFail("invalid response");
                });
            }.bind(this);

            oXhr.onerror = function () {
                BusyIndicator.hide();
                fnFail("network error");
            };

            BusyIndicator.show(0);
            oXhr.send();
        },

        _saveBase64: function (sBase64, sFileName) {
            // accepts plain and URL-safe base64
            var sBin = atob(sBase64.replace(/^data:.*?;base64,/, "").replace(/-/g, "+").replace(/_/g, "/"));
            var aBytes = new Uint8Array(sBin.length);
            for (var i = 0; i < sBin.length; i++) {
                aBytes[i] = sBin.charCodeAt(i);
            }
            this._saveBlob(new Blob([aBytes], {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            }), sFileName);
        },

        _saveBlob: function (oBlob, sFileName) {
            var sUrl = URL.createObjectURL(oBlob);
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

        onSubmitPress: function () {
            if (!this._validateForm()) {
                MessageToast.show("Please fill all the mandatory fields");
                return;
            }

            var bPreviewed = !!this.getView().getModel("preview").getProperty("/result");

            MessageBox.confirm(bPreviewed ? "Do you want to submit?" : "Do you want to submit before Save and Preview?", {
                title: "Confirm",
                actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                emphasizedAction: MessageBox.Action.YES,
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.YES) {
                        this._submitForBidding();
                    }
                }.bind(this)
            });
        },

        onSavePreviewPress: function () {
            if (!this._validateForm()) {
                MessageToast.show("Please fill all the mandatory fields");
                return;
            }

            this._clearPreview();
            this._sendStockLot("previewStockLotUpload", function (oRes) {
                var vRows = oRes.stockLots;
                this.getView().getModel("preview").setData({
                    result: oRes,
                    rows: (vRows && vRows.results) || vRows || []
                });
                this._showResponseErrors(oRes);
            });
        },

        _submitForBidding: function () {
            this._sendStockLot("uploadStockLot", function (oRes) {
                if (this._showResponseErrors(oRes)) {
                    return;
                }
                var sLotNo = oRes.referenceNo || oRes.lotNumber || oRes.lotId || oRes.lotNo;
                var sMsg = sLotNo
                    ? "Your Lot/Reference number " + sLotNo + " has been successfully created."
                    : "Your stock lot has been successfully created.";

                this._resetForm();
                this.getOwnerComponent().getRouter().navTo("RouteStockLotDashboard");
                MessageToast.show(sMsg, { duration: 4000, width: "30em" });
            });
        },

        // Shared request for preview and submit
        _sendStockLot: function (sAction, fnSuccess) {
            var oForm = this.getView().getModel("form");
            var oModel = this.getOwnerComponent().getModel("stockLotOdataModel");

            this._oErrorStack.destroyItems();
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

                oModel.create("/" + sAction, oPayload, {
                    success: function (oData) {
                        BusyIndicator.hide();
                        fnSuccess.call(this, (oData && oData[sAction]) || oData || {});
                    }.bind(this),
                    error: function (oError) {
                        BusyIndicator.hide();
                        this._showRequestErrors(oError);
                    }.bind(this)
                });
            }.bind(this)).catch(function () {
                BusyIndicator.hide();
                this._showErrorPopups([{ message: "Unable to read the selected file" }]);
            }.bind(this));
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

        // ---- Error popups ----
        _showResponseErrors: function (oRes) {
            if (oRes.status !== "VALIDATION_FAILED" && !(oRes.rejectedRows > 0)) {
                return false;
            }
            var aErrors = (oRes.errors && oRes.errors.results) || oRes.errors || [];
            this._showErrorPopups(aErrors.length ? aErrors : [{ message: oRes.message || "Validation failed" }]);
            return true;
        },

        _showRequestErrors: function (oError) {
            var aErrors = [];
            try {
                var oBody = JSON.parse(oError.responseText);
                var oErr = oBody.error || {};
                aErrors = oBody.errors || oErr.details ||
                    (oErr.innererror && oErr.innererror.errordetails) || [];
            } catch (e) {
                // not JSON: fall back to the single message below
            }
            this._showErrorPopups(aErrors.length ? aErrors : [{ message: this._getErrorMessage(oError) }]);
        },

        _showErrorPopups: function (aErrors) {
            aErrors.forEach(function (oErr) {
                var fnLine = function (aParts) {
                    return aParts.filter(Boolean).join("  |  ");
                };
                var sText = [
                    fnLine([oErr.excelRow && "Row " + oErr.excelRow, oErr.errorCode || oErr.code]),
                    (oErr.message && oErr.message.value) || oErr.message,
                    fnLine([oErr.fieldName && "Fields: " + oErr.fieldName, oErr.sourceValue && "Value: " + oErr.sourceValue])
                ].filter(Boolean).join("\n");

                this._oErrorStack.addItem(new MessageStrip({
                    text: sText,
                    type: "Error",
                    showIcon: true,
                    showCloseButton: true,
                    close: function (oEvent) {
                        oEvent.getSource().destroy();
                    }
                }));
            }, this);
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

        // ---- Preview helpers ----
        formatDateTime: function (vDate) {
            return vDate ? new Date(vDate).toLocaleString("en-IN") : "";
        },

        _clearPreview: function () {
            this.getView().getModel("preview").setData({ result: null, rows: [] });
        },

        _resetForm: function () {
            var oForm = this.getView().getModel("form");

            this._oFile = null;
            this.byId("fileUploader").clear();
            this._clearPreview();
            this._oErrorStack.destroyItems();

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