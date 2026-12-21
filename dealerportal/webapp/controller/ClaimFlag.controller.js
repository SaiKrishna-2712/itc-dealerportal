sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "com/itc/dealerportal/utils/formatter",
    "sap/m/MessageBox"
], function (
    BaseController,
    JSONModel,
    Filter,
    FilterOperator,
    MessageToast,
    formatter,
    MessageBox
) {
    "use strict";

    return BaseController.extend(
        "com.itc.dealerportal.controller.ClaimFlag",
        {

            formatter: formatter,

            // ============================================================
            // Lifecycle
            // ============================================================

            onInit: function () {
                var oClaimFlagModel = new JSONModel({
                    selectedTab: "active",
                    displayRows: [],
                    lockedCount: 0,
                    releasedCount: 0,

                    // Create Lock fields
                    EndDateTime: null,
                    Remarks: null
                });

                this.getView().setModel(
                    oClaimFlagModel,
                    "claimFlagModel"
                );

                // Load active lock on initial load
                this._loadActivePortalLock();
            },

            // ============================================================
            // Active Portal Lock
            // ============================================================

            _loadActivePortalLock: function () {
                var oDataModel =
                    this.getOwnerComponent()
                        .getModel("portalLockOdataModel");

                var oClaimFlagModel =
                    this.getView()
                        .getModel("claimFlagModel");

                var aFilters = [
                    new Filter(
                        "Status",
                        FilterOperator.EQ,
                        "LOCKED"
                    )
                ];

                oDataModel.read("/PortalLocks", {
                    filters: aFilters,

                    success: function (oData) {
                        var aLocked = oData.results || [];

                        oClaimFlagModel.setProperty(
                            "/displayRows",
                            aLocked
                        );

                        oClaimFlagModel.setProperty(
                            "/lockedCount",
                            aLocked.length
                        );
                    }.bind(this),

                    error: function (oError) {
                        console.error(
                            "Error fetching active portal lock:",
                            oError
                        );

                        oClaimFlagModel.setProperty(
                            "/displayRows",
                            []
                        );

                        oClaimFlagModel.setProperty(
                            "/lockedCount",
                            0
                        );
                    }
                });
            },

            // ============================================================
            // History
            // ============================================================

            _loadHistory: function (aAdditionalFilters) {
                var oDataModel =
                    this.getOwnerComponent()
                        .getModel("portalLockOdataModel");

                var oClaimFlagModel =
                    this.getView()
                        .getModel("claimFlagModel");

                var aFilters = [
                    new Filter(
                        "Status",
                        FilterOperator.EQ,
                        "RELEASED"
                    )
                ];

                if (aAdditionalFilters &&
                    aAdditionalFilters.length) {

                    aFilters = aFilters.concat(
                        aAdditionalFilters
                    );
                }

                oDataModel.read("/PortalLocks", {
                    filters: aFilters,

                    success: function (oData) {
                        var aReleased = oData.results || [];

                        oClaimFlagModel.setProperty(
                            "/displayRows",
                            aReleased
                        );

                        oClaimFlagModel.setProperty(
                            "/releasedCount",
                            aReleased.length
                        );
                    }.bind(this),

                    error: function (oError) {
                        console.error(
                            "Error fetching portal lock history:",
                            oError
                        );

                        oClaimFlagModel.setProperty(
                            "/displayRows",
                            []
                        );

                        oClaimFlagModel.setProperty(
                            "/releasedCount",
                            0
                        );
                    }
                });
            },

            // ============================================================
            // Create Portal Lock
            // ============================================================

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
                var oDataModel =
                    this.getOwnerComponent()
                        .getModel("portalLockOdataModel");

                var oClaimFlagModel =
                    this.getView()
                        .getModel("claimFlagModel");

                var oDate =
                    oClaimFlagModel.getProperty(
                        "/EndDateTime"
                    );

                if (!oDate) {
                    MessageToast.show(
                        "Please select a valid End Date & Time."
                    );
                    return;
                }

                var oCurrentDateTime = new Date();

                if (oDate <= oCurrentDateTime) {
                    MessageToast.show(
                        "End Date & Time must be in the future."
                    );

                    oClaimFlagModel.setProperty(
                        "/EndDateTime",
                        null
                    );

                    return;
                }

                var oPayload = {
                    endDateTime: oDate.toISOString(),
                    remarks: oClaimFlagModel.getProperty(
                        "/Remarks"
                    )
                };

                oDataModel.create(
                    "/createLock",
                    oPayload,
                    {
                        success: function () {
                            MessageToast.show(
                                "Claim Flag created successfully."
                            );

                            oClaimFlagModel.setProperty(
                                "/EndDateTime",
                                null
                            );

                            oClaimFlagModel.setProperty(
                                "/Remarks",
                                null
                            );

                            this._oCreateClaimFlagDialog.close();

                            // Reload active lock
                            this._loadActivePortalLock();
                        }.bind(this),

                        error: function (oError) {
                            console.error(
                                "Error creating Claim Flag:",
                                oError
                            );

                            MessageBox.error(
                                "Error creating Claim Flag."
                            );
                        }.bind(this)
                    }
                );
            },

            onConfirmCancel: function () {
                var oClaimFlagModel =
                    this.getView()
                        .getModel("claimFlagModel");

                oClaimFlagModel.setProperty(
                    "/EndDateTime",
                    null
                );

                oClaimFlagModel.setProperty(
                    "/Remarks",
                    null
                );

                if (this._oCreateClaimFlagDialog) {
                    this._oCreateClaimFlagDialog.close();
                }
            },

            // ============================================================
            // Release Portal Lock
            // ============================================================

            onStatusRelease: function (oEvent) {
                var oButton = oEvent.getSource();

                var oContext =
                    oButton.getBindingContext(
                        "claimFlagModel"
                    );

                if (!oContext) {
                    MessageToast.show(
                        "Unable to identify the lock."
                    );
                    return;
                }

                var oLockData =
                    oContext.getObject();

                var sLockId = oLockData.ID;

                if (!sLockId) {
                    MessageToast.show(
                        "Lock ID is missing."
                    );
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

                        emphasizedAction:
                            MessageBox.Action.OK,

                        onClose: function (sAction) {

                            if (
                                sAction !==
                                MessageBox.Action.OK
                            ) {
                                return;
                            }

                            this._releaseLock(
                                sLockId
                            );
                        }.bind(this)
                    }
                );
            },

            _releaseLock: function (sLockId) {
                var oDataModel =
                    this.getOwnerComponent()
                        .getModel("portalLockOdataModel");

                var oPayload = {
                    keyID: sLockId
                };

                oDataModel.create(
                    "/updateLock",
                    oPayload,
                    {
                        success: function () {
                            MessageToast.show(
                                "Lock released successfully."
                            );

                            // Reload active lock
                            this._loadActivePortalLock();
                        }.bind(this),

                        error: function (oError) {
                            console.error(
                                "Release lock failed:",
                                oError
                            );

                            MessageBox.error(
                                "Failed to release the lock."
                            );
                        }.bind(this)
                    }
                );
            },

            // ============================================================
            // Tab Selection
            // ============================================================

            onFilterSelect: function (oEvent) {
                var sKey =
                    oEvent.getParameter("key");

                var oClaimFlagModel =
                    this.getView()
                        .getModel("claimFlagModel");

                oClaimFlagModel.setProperty(
                    "/selectedTab",
                    sKey
                );

                if (sKey === "active") {

                    this._loadActivePortalLock();

                } else if (sKey === "history") {

                    // Clear filters whenever history is opened
                    this._clearHistoryFilters();

                    // Load complete history
                    this._loadHistory();
                }
            },

            // ============================================================
            // History Filters
            // ============================================================

            onHistoryFilterGo: function () {
                const oModel =
                    this.getOwnerComponent().getModel("portalLockOdataModel");

                const oClaimFlagModel =
                    this.getView().getModel("claimFlagModel");

                const sUpdatedBy =
                    this.byId("idUpdatedByFilter").getValue().trim();

                const oFromDateTime =
                    this.byId("idUpdatedFromFilter").getDateValue();

                const oToDateTime =
                    this.byId("idUpdatedToFilter").getDateValue();

                // Validate date/time range
                if (
                    oFromDateTime &&
                    oToDateTime &&
                    oFromDateTime > oToDateTime
                ) {
                    MessageToast.show(
                        "Updated From must be earlier than Updated To."
                    );
                    return;
                }

                // Base filter
                const aFilters = [
                    new Filter(
                        "Status",
                        FilterOperator.EQ,
                        "RELEASED"
                    )
                ];

                // Updated By
                if (sUpdatedBy) {
                    aFilters.push(
                        new Filter(
                            "modifiedBy",
                            FilterOperator.Contains,
                            sUpdatedBy
                        )
                    );
                }

                // Date/time filters
                const aDateFilters = [];

                if (oFromDateTime) {
                    aDateFilters.push(
                        new Filter(
                            "modifiedAt",
                            FilterOperator.GE,
                            oFromDateTime
                        )
                    );
                }

                if (oToDateTime) {
                    aDateFilters.push(
                        new Filter(
                            "modifiedAt",
                            FilterOperator.LE,
                            oToDateTime
                        )
                    );
                }

                // IMPORTANT:
                // From and To must be combined using AND
                if (aDateFilters.length > 0) {
                    aFilters.push(
                        new Filter({
                            filters: aDateFilters,
                            and: true
                        })
                    );
                }

                oModel.read("/PortalLocks", {
                    filters: aFilters,

                    success: function (oData) {
                        const aResults = oData.results || [];

                        oClaimFlagModel.setProperty(
                            "/displayRows",
                            aResults
                        );

                        oClaimFlagModel.setProperty(
                            "/releasedCount",
                            aResults.length
                        );
                    }.bind(this),

                    error: function (oError) {
                        console.error(
                            "Failed to fetch portal lock history:",
                            oError
                        );
                    }
                });
            },

            onHistoryFilterReset: function () {
                this.byId("idUpdatedByFilter").setValue("");
                this.byId("idUpdatedFromFilter").setDateValue(null);
                this.byId("idUpdatedToFilter").setDateValue(null);

                this._loadHistory();
            },

            _clearHistoryFilters: function () {
                var oUpdatedBy =
                    this.byId(
                        "idUpdatedByFilter"
                    );

                var oUpdatedFrom =
                    this.byId(
                        "idUpdatedFromFilter"
                    );

                var oUpdatedTo =
                    this.byId(
                        "idUpdatedToFilter"
                    );

                if (oUpdatedBy) {
                    oUpdatedBy.setValue("");
                }

                if (oUpdatedFrom) {
                    oUpdatedFrom.setDateValue(
                        null
                    );
                }

                if (oUpdatedTo) {
                    oUpdatedTo.setDateValue(
                        null
                    );
                }
            }

        }
    );
});