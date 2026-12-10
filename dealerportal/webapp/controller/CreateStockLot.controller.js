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
                stockTypes: [
                    { key: "RB_ZPUC", text: "Prime items excess qty (ZPUC)" }
                ],
                dealers: [],
                selectedDealers: []
            }), "ui");

            this._loadPlants();
            this._loadDealers();
        },
        _loadPlants: function () {
            var that = this;
            var oDataModel = this.getOwnerComponent().getModel("customerOdataModel");
            // var oUiModel = this.getView().getModel("ui");
            var sUrl= "/Plants";

            oDataModel.read(sUrl, {
                success: function (oData) {

                    console.log(oData);
                  
                },
                error: function (oError) {
                    MessageToast.show("Unable to load dashboard data");
                }
            });
        },

        _loadDealers: function () {
            var that = this;
            var oDataModel = this.getOwnerComponent().getModel("customerOdataModel");
            // var oUiModel = this.getView().getModel("ui");
            var sUrl= "/Customers";

            oDataModel.read(sUrl, {
                success: function (oData) {

                    console.log(oData);
                  
                },
                error: function (oError) {
                    MessageToast.show("Unable to load dashboard data");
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

        _submitForBidding: function () {
            var oView = this.getView();
            var oForm = oView.getModel("form");
            var oUi = oView.getModel("ui");

            var aSelectedKeys = oUi.getProperty("/selectedDealers");
            var aInvitedDealers = oUi.getProperty("/dealers").filter(function (d) {
                return aSelectedKeys.indexOf(d.customerId) !== -1;
            });

            var oFields = {
                file: this._oFile,
                stockType: oForm.getProperty("/stockType"),
                invitedDealers: aInvitedDealers, // auto JSON.stringify'd by doFormDataAjax
                plant: oForm.getProperty("/plant"),
                startDateTime: (oUi.getProperty("/startDate") || new Date()).toISOString(),
                validityEndDateTime: oView.byId("endDP").getDateValue().toISOString()
            };

            BusyIndicator.show(0);
            this.doFormDataAjax(
                "pspd_routing/api/stock-lot/uploadExcel",
                "POST",
                oFields,
                function (oData) {
                    BusyIndicator.hide();
                    // TODO: confirm the real response field that holds the lot number
                    var sLotNo = oData && (oData.referenceNo || oData.lotNumber || oData.lotId || oData.lotNo);
                    var sMsg = sLotNo
                        ? "Your Lot/Reference number " + sLotNo + " has been successfully created."
                        : "Your stock lot has been successfully created.";

                    this._resetForm();
                    // _resetForm clears the bound start date; restore it for the next lot
                    oUi.setProperty("/startDate", new Date());
                    oUi.setProperty("/selectedDealers", []);

                    this.getOwnerComponent().getRouter().navTo("RouteStockLotDashboard");
                    MessageToast.show(sMsg, { duration: 4000, width: "30em" });
                }.bind(this),
                function (oXhr) {
                    BusyIndicator.hide();
                    MessageBox.error("Submission failed: " + this._getErrorMessage(oXhr));
                }.bind(this)
            );
        },

        // onUploadPress: function () {
        //     var oView = this.getView();
        //     var oFormModel = oView.getModel("form");

        //     // ---- Validation ----
        //     if (!this._oFile) {
        //         MessageToast.show("Please select an Excel file first");
        //         return;
        //     }

        //     var oStartDP = oView.byId("startDP");
        //     var oEndDP = oView.byId("endDP");

        //     if (!oStartDP.getDateValue() || !oEndDP.getDateValue()) {
        //         MessageToast.show("Please select start and validity end dates");
        //         return;
        //     }

        //     var oFields = {
        //         file: this._oFile,
        //         stockType: oFormModel.getProperty("/stockType"),
        //         invitedDealers: oFormModel.getProperty("/invitedDealers"),
        //         plant: oFormModel.getProperty("/plant"),
        //         startDateTime: this._toUtcMidnightISO(oStartDP.getDateValue()),
        //         validityEndDateTime: this._toUtcMidnightISO(oEndDP.getDateValue())
        //     };

        //     // ---- Call API ----
        //     this.doFormDataAjax(
        //         "api/stock-lot/uploadExcel",
        //         "POST",
        //         oFields,
        //         function (oData) {
        //             BusyIndicator.hide();
        //             MessageToast.show("Upload successful");
        //             this._resetForm();
        //         }.bind(this),
        //         function (oXhr) {
        //             BusyIndicator.hide();
        //             MessageBox.error("Upload failed: " + this._getErrorMessage(oXhr));
        //         }.bind(this)
        //     );
        // },

        onUploadPress: function () {
            if (!this._oFile) {
                MessageToast.show("Please select an Excel file first");
                return;
            }
            
            var oFields = {
                file: this._oFile,
                stockType: "RB_ZPUC",
                invitedDealers: [{ customerId: "1", customerName: "ABC" }], // auto JSON.stringify'd
                plant: "2000",
                startDateTime: "2026-12-09T00:00:00.000Z",
                validityEndDateTime: "2026-12-30T00:00:00.000Z"
            };

            this.doFormDataAjax(
                "pspd_routing/api/stock-lot/uploadExcel",
                "POST",
                oFields,
                function (oData) {
                    MessageToast.show("Upload successful");
                    this._resetForm();
                }.bind(this),
                function (oXhr) {
                    MessageBox.error("Upload failed: " + this._getErrorMessage(oXhr));
                }.bind(this)
            );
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