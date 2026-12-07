sap.ui.define([
  "sap/ui/core/mvc/Controller"
], (Controller) => {
  "use strict";

  return Controller.extend("com.itc.dealerportal.controller.BaseController", {

    doAjax: function (sUrl, sMethod, oData, rSuccess, rError, oHeaders) {
      var that = this;
      sUrl = sap.ui.require.toUrl("com/itc/dealerportal/") + sUrl;
      var headers = {
        "Content-Type": "application/json"
      };
      if (oData) {
        oData = JSON.stringify(oData);
      }
      if (oHeaders) {
        if (oHeaders["Content-Type"]) {
          headers = oHeaders;
        } else {
          Object.assign(headers, oHeaders);
        }
      }

      var tempJsonModel = new sap.ui.model.json.JSONModel();
      this.getView().setModel(tempJsonModel, "tempJsonModel");
      tempJsonModel.loadData(sUrl, oData, true, sMethod, false, true, headers);
      tempJsonModel.attachRequestCompleted(function (oEvent) {
        rSuccess(oEvent.getSource().getData());
      }.bind(rSuccess));
      tempJsonModel.attachRequestFailed(function (oEvent) {
        rError(oEvent);
      }.bind(rError));
    },

    getCurrentUserDetails: function (controller) {
      var that = this;
      var sUrl = "user-api/currentUser";
      var oUserModel = this.getOwnerComponent().getModel("userModel");

      this.doAjax(sUrl, "GET", null, function (oData) {
        // Create initials
        const initials = `${oData.firstname?.[0] || ""}${oData.lastname?.[0] || ""}`.toUpperCase();

        // Create and set user model
        var oUserData = {
          fullName: `${oData.firstname || ""} ${oData.lastname || ""}`,
          email: oData.email || "",
          initials: initials,
          firstname: oData.firstname,
          userName: `${oData.lastname || ""} ${oData.firstname || ""}`
        };
        oUserModel.setData(oUserData);

        // Update avatar initials dynamically
        const oAvatar = controller.byId("profileAvatar");
        if (oAvatar) {
          oAvatar.setInitials(initials);
        }
        console.log(oData);

      }, function (oError) {
        console.log(oError);
      });
    },


    getRouter() {
      return this.getOwnerComponent().getRouter();
    },

    getModel(sName) {
      return this.getView().getModel(sName) || this.getOwnerComponent().getModel(sName);
    },

    getText(sKey, aArgs) {
      return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
    },

    onMenuButtonPress() {
      const oModel = this.getModel("mAppViewModel");
      oModel.setProperty("/isMenuExpanded", !oModel.getProperty("/isMenuExpanded"));
    },

    onItemSelect(oEvent) {
      const sKey = oEvent.getParameter("item").getKey();

      if (!sKey || !this.getRouter().getRoute(sKey)) {
        return;
      }
      this.getRouter().navTo(sKey);
    }
  });
});