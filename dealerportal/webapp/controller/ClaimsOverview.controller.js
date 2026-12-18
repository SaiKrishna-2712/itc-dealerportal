sap.ui.define([
  "com/itc/dealerportal/controller/BaseController",
  "sap/ui/model/json/JSONModel",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/ui/model/Sorter",
  "sap/m/MessageToast"
], (BaseController, JSONModel, Filter, FilterOperator, Sorter, MessageToast) => {
  "use strict";

  return BaseController.extend("com.itc.dealerportal.controller.ClaimsOverview", {

    onInit() {
      this._bDescending = true;
      this._aCustomerOptions = [];

      this.getView().setModel(new JSONModel({
        filterOptions: { customers: [] },
        rows: [],
        detailRows: [],
        showDetails: false,
        selectedClaim: null,
        selectedClaimTab: "information"
      }), "claims");
      this.getView().setModel(new JSONModel(this._getDefaultFilters()), "filter");

      this.getRouter()
        .getRoute("RouteClaimsOverview")
        .attachPatternMatched(this._onRouteMatched, this);
    },

    _onRouteMatched() {
      this._loadData();
      this._loadCustomers();
    },

    _getDefaultFilters() {
      return {
        tab: "overview",
        customer: "",
        claimFrom: null,
        claimTo: null,
        dnFrom: null,
        dnTo: null,
        search: ""
      };
    },

    _loadData() {
      const oView = this.getView();

      oView.setBusy(true);
      oView.getModel("claims")
        .loadData(sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/claimsOverview.json"))
        .then(() => {
          oView.getModel("claims").setProperty("/filterOptions/customers", this._aCustomerOptions);
          oView.getModel("claims").setProperty("/showDetails", false);
          this._applyTab();
        })
        .catch(() => MessageToast.show("Unable to load claims overview"))
        .finally(() => oView.setBusy(false));
    },

    _loadCustomers() {
      const oRequest = new JSONModel();
      oRequest.loadData(
        "/pspd_routing/odata/v4/zdealerportal/Customers",
        null,
        true,
        "GET",
        false,
        false,
        { Accept: "application/json" }
      ).then(() => {
        const oData = oRequest.getData();
        const aCustomers = Array.isArray(oData)
          ? oData
          : (oData.value || oData.results || (oData.d && oData.d.results) || []);
        this._aCustomerOptions = [{ key: "*", name: this.getView().getModel("i18n").getResourceBundle().getText("allCustomers") }]
          .concat(aCustomers.map((oCustomer) => {
          const sId = String(oCustomer.Customer_ID || "").trim();
          const sName = String(oCustomer.Customer_Name || "").trim();
          return sId && sName ? { key: sId, name: sName } : null;
        }).filter(Boolean));
        this.getView().getModel("claims").setProperty("/filterOptions/customers", this._aCustomerOptions);
      }).catch((oError) => {
        console.error("Unable to load Claims Overview customers", oError);
        MessageToast.show("Unable to load customers");
      });
    },

    _applyTab() {
      const sTab = this.getView().getModel("filter").getProperty("/tab");
      const aFilters = sTab === "overview" ? [] : [new Filter("group", FilterOperator.EQ, sTab)];

      this.byId("idClaimsOverviewTable").getBinding("rows").filter(aFilters);
    },

    _setTab(sTab) {
      this.getView().getModel("filter").setProperty("/tab", sTab);
      if (sTab === "overview") {
        this.getView().getModel("claims").setProperty("/showDetails", false);
        this._applyTab();
        return;
      }
      this.getView().getModel("claims").setProperty("/showDetails", true);
      this._loadStatusClaims(sTab);
    },

    _getODataResults(oData) {
      if (Array.isArray(oData)) {
        return oData;
      }
      if (!oData) {
        return [];
      }
      var aResults = [oData.value, oData.results, oData.claims, oData.getClaims, oData.d && oData.d.results]
        .find(Array.isArray);
      return aResults || [];
    },

    _getClaimGroup(oClaim) {
      var sGroup = String(oClaim.group || oClaim.statusGroup || "").toLowerCase().replace(/[^a-z]/g, "");
      var sStatus = [oClaim.status, oClaim.claimStatus, oClaim.ClaimStatus, oClaim.description]
        .filter(Boolean).join(" ").toLowerCase();
      var sFlag = String(oClaim.flag || oClaim.Flag || "").toUpperCase();
      if (sGroup === "rejected" || sFlag === "R" || /reject/.test(sStatus)) {
        return "Rejected";
      }
      if (sGroup === "approved" || sFlag === "A" || /approv/.test(sStatus)) {
        return "Approved";
      }
      if (sGroup === "pending" || sFlag === "PS" || /pending|resubmission|re-submission/.test(sStatus)) {
        return "Pending";
      }
      if (sGroup === "inprogress" || sFlag === "MT" || sFlag === "DR" || /in[\s-]*progress|in[\s-]*process|marketing|deputy region/.test(sStatus)) {
        return "InProgress";
      }
      return sGroup;
    },

    _filterStatusClaims(aRows) {
      var oFilters = this.getView().getModel("filter").getData();
      var sQuery = String(oFilters.search || "").trim().toLowerCase();
      return aRows.filter(function (oRow) {
        var sCustomerFilter = oFilters.customer === "*" ? "" : oFilters.customer;
        var aCustomerValues = [oRow.customerId, oRow.customerName, oRow.customer];
        var oCustomer = this._aCustomerOptions.find(function (oOption) {
          return String(oOption.key) === String(sCustomerFilter);
        });
        var bCustomerMatch = !sCustomerFilter || !aCustomerValues.some(Boolean)
          || aCustomerValues.some(function (sValue) {
            return [sCustomerFilter, oCustomer && oCustomer.name].filter(Boolean)
              .some(function (sExpected) {
                return String(sValue).toLowerCase() === String(sExpected).toLowerCase();
              });
          });
        var sClaimDate = oRow.docDate;
        var sDebitNoteDate = oRow.debitNoteDate;
        var bClaimDateMatch = !sClaimDate
          || ((!oFilters.claimFrom || sClaimDate >= this._toIso(oFilters.claimFrom))
            && (!oFilters.claimTo || sClaimDate <= this._toIso(oFilters.claimTo)));
        var bDebitNoteDateMatch = !sDebitNoteDate
          || ((!oFilters.dnFrom || sDebitNoteDate >= this._toIso(oFilters.dnFrom))
            && (!oFilters.dnTo || sDebitNoteDate <= this._toIso(oFilters.dnTo)));
        var bSearchMatch = !sQuery || [
          oRow.claimNumber, oRow.claimYear, oRow.claimType, oRow.subClaimType,
          oRow.invoiceNumber, oRow.docNo, oRow.businessArea, oRow.consignee,
          oRow.status, oRow.customerName
        ].some(function (sValue) {
          return String(sValue || "").toLowerCase().includes(sQuery);
        });
        return this._getClaimGroup(oRow) === oFilters.tab
          && bCustomerMatch && bClaimDateMatch && bDebitNoteDateMatch && bSearchMatch;
      }.bind(this));
    },

    _toIso(oDate) {
      if (!oDate) {
        return "";
      }
      var oValue = oDate instanceof Date ? oDate : new Date(oDate);
      return isNaN(oValue.getTime()) ? "" : oValue.toISOString().slice(0, 10);
    },

    _loadStatusClaims(sTab) {
      var oView = this.getView();
      var oRequest = new JSONModel();
      oView.setBusy(true);
      oRequest.loadData(
        "/pspd_routing/odata/v4/finance/getClaims",
        null,
        true,
        "GET",
        false,
        false,
        { Accept: "application/json" }
      ).then(function () {
        var aRows = this._getODataResults(oRequest.getData()).filter(function (oClaim) {
          return oClaim && typeof oClaim === "object";
        }).map(function (oClaim) {
          var sInvoiceNumber = oClaim.invoiceNumber || oClaim.InvoiceNumber || oClaim.invoiceNo || "";
          var sStatus = oClaim.status || oClaim.Status || oClaim.claimStatus || oClaim.ClaimStatus || "";
          var aClaimItems = oClaim.claimItems || oClaim.ClaimItems || oClaim.items || oClaim.Items || [];
          return Object.assign({}, oClaim, {
            claimNumber: oClaim.claimNumber || oClaim.ClaimNumber || oClaim.claimNo || oClaim.ID || "",
            claimYear: String(oClaim.claimYear || oClaim.ClaimYear || ""),
            claimType: oClaim.claimType || oClaim.ClaimType || oClaim.claimTypeName || "",
            subClaimType: oClaim.subClaimType || oClaim.SubClaimType || "",
            invoiceNumber: sInvoiceNumber,
            docNo: oClaim.docNo || oClaim.DocNo || sInvoiceNumber,
            docDate: String(oClaim.docDate || oClaim.DocDate || "").slice(0, 10),
            debitNoteDate: String(oClaim.debitNoteDate || oClaim.DebitNoteDate || oClaim.dnDate || "").slice(0, 10),
            businessArea: oClaim.businessArea || oClaim.BusinessArea || "",
            consignee: oClaim.consignee || oClaim.Consignee || "",
            claimValue: Number(oClaim.claimValue || oClaim.ClaimValue) || 0,
            status: sStatus,
            lastUpdated: oClaim.lastUpdated || oClaim.LastUpdated || oClaim.modifiedAt || "",
            customer: oClaim.customer || oClaim.customerId || oClaim.Customer_ID || oClaim.Customer_Name || "",
            customerId: oClaim.customerId || oClaim.Customer_ID || "",
            customerName: oClaim.customerName || oClaim.Customer_Name || "",
            claimStatus: sStatus,
            claimType: oClaim.claimType || oClaim.ClaimType || oClaim.claimTypeName || "",
            subClaimType: oClaim.subClaimType || oClaim.SubClaimType || "",
            submittedOn: oClaim.submittedOn || oClaim.SubmittedOn || oClaim.createdAt || oClaim.CreatedAt || "",
            reasonCode: oClaim.reasonCode || oClaim.ReasonCode || "",
            claimQuantity: oClaim.claimQuantity || oClaim.ClaimQuantity || oClaim.quantity || oClaim.Quantity || "",
            remarks: oClaim.remarks || oClaim.Remarks || "",
            otherCharges: Number(oClaim.otherCharges || oClaim.OtherCharges) || 0,
            invoiceAmount: Number(oClaim.invoiceAmount || oClaim.InvoiceAmount) || 0,
            freight: Number(oClaim.freight || oClaim.Freight) || 0,
            product: oClaim.product || oClaim.Product || "",
            claimItems: (Array.isArray(aClaimItems) ? aClaimItems : []).filter(function (oItem) {
              return oItem && typeof oItem === "object";
            }).map(function (oItem) {
              return Object.assign({}, oItem, {
                doNumber: oItem.doNumber || oItem.DONumber || oItem.DeliveryOrderNumber || oItem.DONo || "",
                item: oItem.item || oItem.Item || oItem.itemNumber || oItem.ItemNumber || "",
                description: oItem.description || oItem.Description || oItem.itemDescription || "",
                invoiceQuantity: oItem.invoiceQuantity || oItem.InvoiceQuantity || oItem.quantity || oItem.Quantity || "",
                invoiceAmount: oItem.invoiceAmount || oItem.InvoiceAmount || 0,
                claimAmount: oItem.claimAmount || oItem.ClaimAmount || 0
              });
            }),
            attachments: oClaim.attachments || oClaim.Attachments || oClaim.documents || oClaim.Documents || []
          });
        });
        this._aStatusClaimRows = aRows;
        this._applyStatusClaimFilters();
      }.bind(this)).catch(function (oError) {
        console.error("Unable to load claims for status " + sTab, oError);
        MessageToast.show("Unable to load claims");
      }).finally(function () {
        oView.setBusy(false);
      });
    },

    _applyStatusClaimFilters() {
      var aRows = this._filterStatusClaims(this._aStatusClaimRows || []);
      this.getView().getModel("claims").setProperty("/detailRows", aRows);
    },

    onDetailSearch(oEvent) {
      this.getView().getModel("filter").setProperty("/search", oEvent.getParameter("newValue") || "");
      this._applyStatusClaimFilters();
    },

    onClaimNumberPress(oEvent) {
      var oRow = oEvent.getSource().getBindingContext("claims").getObject();
      var oClaim = Object.assign({}, oRow, {
        submittedOn: oRow.submittedOn || oRow.SubmittedOn || oRow.createdAt || oRow.CreatedAt || "",
        claimType: oRow.claimType || oRow.ClaimType || oRow.claimTypeName || "",
        subClaimType: oRow.subClaimType || oRow.SubClaimType || "",
        reasonCode: oRow.reasonCode || oRow.ReasonCode || "",
        claimQuantity: oRow.claimQuantity || oRow.ClaimQuantity || oRow.quantity || oRow.Quantity || "",
        remarks: oRow.remarks || oRow.Remarks || "",
        otherCharges: Number(oRow.otherCharges || oRow.OtherCharges) || 0,
        invoiceAmount: Number(oRow.invoiceAmount || oRow.InvoiceAmount) || 0,
        freight: Number(oRow.freight || oRow.Freight) || 0,
        product: oRow.product || oRow.Product || "",
        attachments: oRow.attachments || oRow.Attachments || oRow.documents || oRow.Documents || []
      });
      this.getView().getModel("claims").setProperty("/selectedClaim", oClaim);
      this.getView().getModel("claims").setProperty("/selectedClaimTab", "information");
      this.byId("idClaimsOverviewPage").scrollTo(0, 0);
    },

    onClaimDetailsBack() {
      this.getView().getModel("claims").setProperty("/selectedClaim", null);
      this.byId("idClaimsOverviewPage").scrollTo(0, 0);
    },

    onClaimDetailsTab(oEvent) {
      this.getView().getModel("claims").setProperty("/selectedClaimTab", oEvent.getParameter("key"));
    },

    onTabSelect(oEvent) {
      this._setTab(oEvent.getParameter("key"));
    },

    onClaimDescriptionPress(oEvent) {
      var oRow = oEvent.getSource().getBindingContext("claims").getObject();
      if (!oRow.group || oRow.group === "Summary") {
        return;
      }
      this._setTab(oRow.group);
    },

    onSort() {
      this._bDescending = !this._bDescending;
      this.byId("idClaimsOverviewTable").getBinding("rows").sort(new Sorter("description", this._bDescending));
    },

    onRefresh() {
      var sTab = this.getView().getModel("filter").getProperty("/tab");
      if (sTab === "overview") {
        this._loadData();
      } else {
        this._loadStatusClaims(sTab);
      }
    },

    onNewClaim() {
      this.getRouter().navTo("RouteClaims");
    },

    onApplyFilter() {
      var sTab = this.getView().getModel("filter").getProperty("/tab");
      if (sTab === "overview") {
        this._loadData();
      } else {
        this._loadStatusClaims(sTab);
      }
    },

    onResetFilter() {
      this.getView().getModel("filter").setData(this._getDefaultFilters());
      this._loadData();
    }
  });
});
