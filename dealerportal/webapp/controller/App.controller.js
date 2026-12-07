
sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast"
], (BaseController, Device, MessageToast) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.App", {

        onInit() {
            var mAppViewModel = this.getOwnerComponent().getModel("mAppViewModel");
            mAppViewModel.setProperty("/isMenuExpanded", false);
            this.getCurrentUserDetails(this);
            this.getUserRoleDetails();
            this.openErpSystemSelectionPopup();
            this.getOwnerComponent().getRouter()
                .attachRouteMatched(this._closeMobileMenu, this);
        },

        getUserRoleDetails: function () {
            console.log("Function Triggered");
        },

        openErpSystemSelectionPopup: function () {
            if (!this._oErpSelectionDialog) {
                this._oErpSelectionDialog = sap.ui.xmlfragment(
                    this.getView().getId(),
                    "com.itc.dealerportal.view.fragments.ErpSystemSelection", this
                );

                this.getView().addDependent(this._oErpSelectionDialog);
            }

            this._oErpSelectionDialog.open();
        },


        onErpOptionPress: function (oEvent) {
            const oItem = oEvent.getSource();
            let sErpSystem;

            if (oItem.getId().includes("pspdItem")) {
                sErpSystem = "PSPD";

                this.byId("pspdRadio").setSelected(true);
                this.byId("cppRadio").setSelected(false);

            } else if (oItem.getId().includes("cppItem")) {
                sErpSystem = "CPP";

                this.byId("cppRadio").setSelected(true);
                this.byId("pspdRadio").setSelected(false);
            }

            if (sErpSystem) {
                this._selectErpSystem(sErpSystem);
            }
        },

        onErpSelectionChange: function (oEvent) {
            const oRadioButton = oEvent.getSource();

            if (!oRadioButton.getSelected()) {
                return;
            }

            let sErpSystem;

            if (oRadioButton.getId().includes("pspdRadio")) {
                sErpSystem = "PSPD";
            } else if (oRadioButton.getId().includes("cppRadio")) {
                sErpSystem = "CPP";
            }

            if (sErpSystem) {
                this._selectErpSystem(sErpSystem);
            }
        },

        _selectErpSystem: function (sErpSystem) {
            const oDialog = this._oErpSelectionDialog;

            // Prevent multiple selections while API call is in progress

            console.log(sErpSystem);
            this._oErpSelectionDialog.close();
            this._initializeApplication();
            // fetch("/portal/selectSystem", {
            //     method: "POST",
            //     headers: {
            //         "Content-Type": "application/json"
            //     },
            //     body: JSON.stringify({
            //         erpSystem: sErpSystem
            //     })
            // })
            //     .then((oResponse) => {
            //         if (!oResponse.ok) {
            //             throw new Error(
            //                 `ERP selection failed: ${oResponse.status}`
            //             );
            //         }

            //         return oResponse.json();
            //     })
            //     .then((oData) => {
            //         console.log("ERP system selected successfully:", oData);

            //         // Store selected ERP system locally if required
            //         this._selectedErpSystem = sErpSystem;

            //         // Close dialog only after successful API call
            //         oDialog.close();
            //     })
            //     .catch((oError) => {
            //         console.error("Error selecting ERP system:", oError);

            //         sap.m.MessageBox.error(
            //             "Unable to select the ERP system. Please try again."
            //         );
            //     })
            //     .finally(() => {
            //         oDialog.setBusy(false);
            //     });
        },

        _initializeApplication: function () {

            const oRouter = this.getOwnerComponent().getRouter();

            // Initialize router only now
            oRouter.initialize();

        },

        onMenuButtonPress() {
            var oToolPage = this.byId("toolPage");
            this._setMenuExpanded(!oToolPage.getSideExpanded());
        },

        _setMenuExpanded(bExpanded) {
            this.getOwnerComponent().getModel("mAppViewModel")
                .setProperty("/isMenuExpanded", bExpanded);
            this.byId("toolPage").setSideExpanded(bExpanded);
            this.byId("sideNavigation").setExpanded(bExpanded);
        },

        _closeMobileMenu() {
            if (Device.system.phone) {
                this._setMenuExpanded(false);
            }
        },

        onItemSelect(oEvent) {
            var sKey = oEvent.getParameter("item").getKey();
            var oRouter = this.getOwnerComponent().getRouter();

            if (oRouter.getRoute(sKey)) {
                oRouter.navTo(sKey);
            } else {
                MessageToast.show(this.getText("navigationUnavailable"));
            }

            this._closeMobileMenu();
        },

        onNotificationsPress() {
            MessageToast.show(this.getText("notificationsUnavailable"));
        },

        onAvatarPressed() {
            MessageToast.show(this.getText("profileUnavailable"));
        }

    });
});
