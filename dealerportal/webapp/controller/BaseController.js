sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "com/itc/dealerportal/utils/service/AuthorizationService"
], (Controller, AuthorizationService) => {
  "use strict";

  return Controller.extend("com.itc.dealerportal.controller.BaseController", {

    doAjax: function (sUrl, sMethod, oData, rSuccess, rError, oHeaders) {
      var that = this;
      if (!/^(?:[a-z]+:)?\/\//i.test(sUrl) && sUrl.charAt(0) !== "/") {
        sUrl = sap.ui.require.toUrl("com/itc/dealerportal/") + sUrl;
      }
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

    doFormDataAjax: function (sUrl, sMethod, oFields, rSuccess, rError, oHeaders) {
      sUrl = sap.ui.require.toUrl("com/itc/dealerportal/") + sUrl;

      var oHeadersCopy = Object.assign({}, oHeaders);
      // Remove Content-Type if someone passed it, the browser must set the boundary
      Object.keys(oHeadersCopy).forEach(function (sKey) {
        if (sKey.toLowerCase() === "content-type") {
          delete oHeadersCopy[sKey];
        }
      });

      jQuery.ajax({
        url: sUrl,
        method: sMethod || "POST",
        data: this._buildFormData(oFields),
        processData: false,
        contentType: false,
        headers: oHeadersCopy,
        success: function (oData) {
          if (rSuccess) { rSuccess(oData); }
        },
        error: function (oXhr) {
          if (rError) { rError(oXhr); }
        }
      });
    },

    /**
 * Builds a FormData object from a plain JS object.
 * - File/Blob values are appended as files
 * - Objects/arrays are JSON.stringify'd
 * - null/undefined values are skipped
 * - everything else is converted to string
 */
    _buildFormData: function (oFields) {
      var oFormData = new FormData();

      Object.keys(oFields || {}).forEach(function (sKey) {
        var vValue = oFields[sKey];

        if (vValue === null || vValue === undefined) {
          return;
        }
        if (vValue instanceof File) {
          oFormData.append(sKey, vValue, vValue.name);
        } else if (vValue instanceof Blob) {
          oFormData.append(sKey, vValue);
        } else if (typeof vValue === "object") {
          oFormData.append(sKey, JSON.stringify(vValue));
        } else {
          oFormData.append(sKey, String(vValue));
        }
      });

      return oFormData;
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
    },

    _isRouteAuthorized: function (sRouteName) {

      var oRouteScopes = {

        /*
         * SALES ORDER
         */

        RouteSalesOrderManagement: [
          "Order.Read",
          "Order.Monitor"
        ],

        RouteOrderEnquiry: [
          "Order.Create"
        ],

        RouteCreateSalesOrder: [
          "Order.Create"
        ],

        /*
         * DISPATCH
         */

        RouteDispatch: [
          "Dispatch.Read"
        ],

        /*
         * DELIVERY
         */

        RouteDeliveryConfirmation: [
          "DeliveryConfirmation.Read"
        ],

        /*
         * FINANCE
         */

        RoutePaymentOverview: [
          "Payment.Read",
          "FinanceOverview.Read"
        ],

        RoutePayments: [
          "Payment.Read"
        ],

        RouteInvoiceStatus: [
          "Invoice.Read",
          "Adjustment.Read"
        ],

        /*
         * CLAIMS
         */

        RouteClaims: [
          "Claim.Submit"
        ],

        RouteClaimsOverview: [
          "Claim.Read"
        ],

        /*
         * REPORTS
         */

        RouteDealerFGStock: [
          "DealerFGStock.Read"
        ],

        RouteInvoiceDnCn: [
          "Invoice.Read",
          "Adjustment.Read"
        ],

        RouteTestCertificate: [
          "TestCertificate.Read"
        ],

        RouteComplaintStatus: [
          "Complaint.Read"
        ],

        /*
         * STOCK LOT
         */

        RouteStockLotDashboard: [
          "StockLot.Read"
        ],

        RouteStockBidOverview: [
          "StockLot.Read"
        ],

        RouteStockBidEvaluation: [
          "StockLot.Approve"
        ],

        RouteStockBidReport: [
          "StockLot.Report"
        ],

        RouteStockLotApplication: [
          "StockLot.Bid"
        ]
      };

      var aRequiredScopes =
        oRouteScopes[sRouteName];

      /*
       * No restriction configured
       */
      if (!aRequiredScopes) {

        return true;
      }

      /*
       * User needs at least one
       * of the required scopes.
       */
      return AuthorizationService.hasAnyScope(
        aRequiredScopes
      );
    }

  });
});
