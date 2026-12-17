sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "com/itc/dealerportal/utils/formatter",
    "sap/m/MessageBox"
], function (BaseController, JSONModel, Filter, FilterOperator, MessageToast, formatter, MessageBox) {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.ClaimFlag", {

        formatter: formatter,

        onInit: function () {
            this.getView().setModel(new JSONModel(), "claimFlagModel");
            this._getAllLocks();
        },

        _getAllLocks: function () {
            var oDataModel = this.getOwnerComponent().getModel("portalLockOdataModel");
            var that = this;
            var sUrl = "/getAllLocks";
            var oClaimFlagModel = this.getView().getModel("claimFlagModel");

            oDataModel.read(sUrl, {
                success: function (oData) {
                    oClaimFlagModel.setProperty("/claimFlags", oData.results);
                },
                error: function (oError) {
                }
            });
        },

        onScheduleNewClaimFlag: function () {
            if (!this._oCreateClaimFlagDialog) {

                this._oCreateClaimFlagDialog =
                    sap.ui.xmlfragment(
                        this.getView().getId(),
                        "com.itc.dealerportal.view.fragments.ScheduleNewClaimFlag",
                        this
                    );

                this.getView().addDependent(
                    this._oCreateClaimFlagDialog
                );
            }

            this._oCreateClaimFlagDialog.open();
        },

        onConfirmSubmit: function () {
            var oDataModel = this.getOwnerComponent().getModel("portalLockOdataModel");
            var that = this;
            var oClaimFlagModel = this.getView().getModel("claimFlagModel");
            var sUrl = "/createLock";
            var oDate = oClaimFlagModel.getProperty("/EndDateTime");
            var sDateTime = oDate.toISOString();

            var oPayload = {
                "endDateTime": sDateTime,
                "remarks": oClaimFlagModel.getProperty("/Remarks")
            };

            oDataModel.create(sUrl, oPayload, {
                success: function (oData) {
                    MessageToast.show("Claim Flag created successfully");
                    that._getAllLocks();
                    oClaimFlagModel.setProperty("/EndDateTime", null);
                    oClaimFlagModel.setProperty("/Remarks", null);
                    that._oCreateClaimFlagDialog.close();
                },
                error: function (oError) {
                    MessageToast.show("Error creating Claim Flag");
                }
            });
        },

        onConfirmCancel: function () {
            var oClaimFlagModel = this.getView().getModel("claimFlagModel");
            oClaimFlagModel.setProperty("/EndDateTime", null);
            oClaimFlagModel.setProperty("/Remarks", null);

            this._oCreateClaimFlagDialog.close();
        },

        onStatusRelease: function (oEvent) {
            var that = this;
            var oButton = oEvent.getSource();

            // Get the binding context of the selected row
            var oContext = oButton.getBindingContext("claimFlagModel");

            if (!oContext) {
                MessageToast.show("Unable to identify the lock.");
                return;
            }

            var oLockData = oContext.getObject();

            // Get the lock ID
            var sLockId = oLockData.ID;

            if (!sLockId) {
                MessageToast.show("Lock ID is missing.");
                return;
            }

            MessageBox.confirm(
                "Are you sure you want to release this lock?",
                {
                    title: "Release Lock",
                    actions: [
                        MessageBox.Action.OK,
                        MessageBox.Action.CANCEL
                    ],
                    emphasizedAction: MessageBox.Action.OK,

                    onClose: function (sAction) {

                        if (sAction !== MessageBox.Action.OK) {
                            return;
                        }

                        var oDataModel = this.getOwnerComponent()
                            .getModel("portalLockOdataModel");

                        var sPath = "/updateLock";

                        var oPayload = {
                            keyID: sLockId
                        };

                        oDataModel.create(
                            sPath,
                            oPayload,
                            {
                                success: function () {

                                    MessageToast.show("Lock released successfully.");

                                    // Refresh the table data
                                    that._getAllLocks();

                                }.bind(this),

                                error: function (oError) {

                                    console.error("Release lock failed:", oError);

                                    MessageBox.error(
                                        "Failed to release the lock."
                                    );
                                }.bind(this)
                            }
                        );
                    }.bind(this)
                }
            );
        }

    });
});
