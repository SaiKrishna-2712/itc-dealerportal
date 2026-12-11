sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/BusyIndicator"
], (BaseController, Device, MessageToast, MessageBox, BusyIndicator) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.CreateStockLot", {
        _oFile: null,

        onInit: function () {
            this.getView().setModel(new sap.ui.model.json.JSONModel({
                stockType: "RB_ZPUC",
                plant: "2000",
                invitedDealers: [
                    { customerId: "1", customerName: "ABC" }
                ]
            }), "form");

            // UI-only model: plants and dealers come from the API, stock types are static
            this.getView().setModel(new sap.ui.model.json.JSONModel({
                startDate: new Date(),
                plants: [],
                stockTypes: [],
                dealers: [],
                selectedDealers: []
            }), "ui");

            this._loadPlants();
            this._loadDealers();
            this._loadStockTypes();
        },
        _loadPlants: function () {
            var oUiModel = this.getView().getModel("ui");
            var oDataModel = this.getOwnerComponent().getModel("customerOdataModel");

            oDataModel.read("/PlantSet", {
                success: function (oData) {
                    console.log("PlantSet", oData.results);
                    var aPlants = (oData.results || []).map(function (oPlant) {
                        return {
                            key: oPlant.plant,
                            text: oPlant.plant + " - " + oPlant.plantName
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

            oDataModel.read("/CustomerSet", {
                success: function (oData) {
                    console.log("CustomerSet", oData.results);
                    // keep only the two fields the API expects in invitedDealers (drops __metadata)
                    oUiModel.setProperty("/dealers", (oData.results || []).map(function (oCust) {
                        return { customerId: oCust.customerId, customerName: oCust.customerName };
                    }));
                },
                error: function () {
                    MessageToast.show("Unable to load dealers");
                }
            });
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

        onFileChange: function (oEvent) {
            var aFiles = oEvent.getParameter("files");
            this._oFile = aFiles && aFiles.length ? aFiles[0] : null;
        },

        onFileTypeMismatch: function () {
            this._oFile = null;
            MessageToast.show("Only .xls / .xlsx files are allowed");
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteStockLotDashboard");
        },

        onDownloadTemplate: function () {
            // TODO: hook up template download once backend/template path is available
            MessageToast.show("Template download not available yet");
        },

        // ---- Submit for Bidding: validate -> confirm popup -> API -> navigate + toast ----
        onSubmitPress: function () {
            var oView = this.getView();

            if (!this._oFile) {
                MessageToast.show("Please select an Excel file first");
                return;
            }
            if (!oView.getModel("ui").getProperty("/selectedDealers").length) {
                MessageToast.show("Please select at least one eligible dealer");
                return;
            }
            if (!oView.byId("endDP").getDateValue()) {
                MessageToast.show("Please select validity end date & time");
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
                    startDateTime: (oUi.getProperty("/startDate") || new Date()).toISOString(),
                    validityEndDateTime: oView.byId("endDP").getDateValue().toISOString()
                };

                oModel.create("/uploadStockLot", oPayload, {
                    success: function (oData) {
                        BusyIndicator.hide();
                        var oRes = (oData && oData.uploadStockLot) || oData || {};
                        var sLotNo = oRes.referenceNo || oRes.lotNumber || oRes.lotId || oRes.lotNo;
                        var sMsg = sLotNo
                            ? "Your Lot/Reference number " + sLotNo + " has been successfully created."
                            : "Your stock lot has been successfully created.";

                        this._resetForm();
                        oUi.setProperty("/startDate", new Date());
                        oUi.setProperty("/selectedDealers", []);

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

        _resetForm: function () {
            this._oFile = null;
            this.getView().byId("fileUploader").clear();
            this.getView().byId("startDP").setValue("");
            this.getView().byId("endDP").setValue("");
        }
    });
});