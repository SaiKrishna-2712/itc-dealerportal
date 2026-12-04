sap.ui.define([
  "com/itc/dealerportal/controller/BaseController",
  "sap/ui/model/json/JSONModel",
  "sap/ui/core/format/DateFormat",
  "sap/m/MessageToast"
], (BaseController, JSONModel, DateFormat, MessageToast) => {
  "use strict";

  const DATE_FORMAT = DateFormat.getDateInstance({ pattern: "yyyy-MM-dd" });

  return BaseController.extend("com.itc.dealerportal.controller.PaymentCreate", {

    onInit() {
      this.getView().setModel(new JSONModel({}), "options");
      this.getView().setModel(new JSONModel(this._getDefaultForm()), "form");
      this.getView().setModel(new JSONModel(this._getDefaultUi()), "ui");

      this.getRouter()
        .getRoute("RoutePaymentCreate")
        .attachPatternMatched(this._onRouteMatched, this);
    },

    _onRouteMatched() {
      this._resetForm();
      this._resetUi();
      this._loadOptions();
    },

    _getDefaultForm() {
      return {
        customer: "",
        paymentType: "",
        docDateFrom: null,
        docDateTo: null,
        dueDateFrom: null,
        dueDateTo: null,
        documentNo: "",
        documentTypes: [],
        overDueDays: "",
        referenceNo: "",
        instrumentType: "",
        draweeBank: "",
        tds194Q: 0,
        tds194A: 0,
        instrumentNo: "",
        instrumentAmount: "",
        depositingBank: "",
        businessArea: "",
        paymentDate: null,
        reason: ""
      };
    },

    _getDefaultUi() {
      return {
        step: 1,
        searched: false,
        showSettlementCriteria: true,
        showStandardPaymentFields: true,
        showAdvancePaymentFields: false,
        results: [],
        resultCount: 0,
        selectedCount: 0,
        selected: [],
        selectedRows: [],
        totalAmount: 0
      };
    },

    _resetForm() {
      this.getView().getModel("form").setData(this._getDefaultForm());
    },

    _resetUi() {
      this.getView().getModel("ui").setData(this._getDefaultUi());
    },

    _loadOptions() {
      this.getView().getModel("options")
        .loadData(sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/paymentCreate.json"))
        .catch(() => MessageToast.show("Unable to load payment options"));
    },

    _toIso(oDate) {
      return oDate ? DATE_FORMAT.format(oDate) : "";
    },

    _inRange(sValue, oFrom, oTo) {
      if (!oFrom) {
        return true;
      }
      return sValue >= this._toIso(oFrom) && sValue <= this._toIso(oTo || oFrom);
    },

    _setSelected(aItems) {
      const oUi = this.getView().getModel("ui");
      const aSelectedItems = aItems.map((oItem) => {
        const nTdsAmount = Number(oItem.tdsAmount ?? oItem.tds ?? 0);

        return {
          ...oItem,
          baseForTds: Number(oItem.baseForTds ?? 0),
          tdsAmount: nTdsAmount,
          balancePayable: Number(
            oItem.balancePayable ?? (Number(oItem.balanceAmount || 0) - nTdsAmount)
          )
        };
      });
      const nDoc = aSelectedItems.reduce((nSum, oItem) => nSum + Number(oItem.docAmount || 0), 0);
      const nBalance = aSelectedItems.reduce((nSum, oItem) => nSum + Number(oItem.balanceAmount || 0), 0);
      const oTotals = aSelectedItems.reduce((oSum, oItem) => ({
        tds: oSum.tds + Number(oItem.tds || 0),
        baseForTds: oSum.baseForTds + oItem.baseForTds,
        tdsAmount: oSum.tdsAmount + oItem.tdsAmount,
        balancePayable: oSum.balancePayable + oItem.balancePayable
      }), { tds: 0, baseForTds: 0, tdsAmount: 0, balancePayable: 0 });

      oUi.setProperty("/selected", aSelectedItems);
      oUi.setProperty("/selectedRows", aSelectedItems.concat([{
        isTotal: true,
        docAmount: nDoc,
        balanceAmount: nBalance,
        ...oTotals
      }]));
      oUi.setProperty("/totalAmount", nBalance);
      this.getView().getModel("form").setProperty("/instrumentAmount", nBalance);
    },

    onSearch() {
      const oForm = this.getView().getModel("form").getData();
      const oUi = this.getView().getModel("ui");
      const oOptions = this.getView().getModel("options");
      const aAll = oOptions.getProperty("/openItems") || [];

      const aResults = aAll.filter((oItem) =>
        (!oForm.customer || oItem.customer === oForm.customer)
        && this._inRange(oItem.docDate, oForm.docDateFrom, oForm.docDateTo)
        && this._inRange(oItem.dueDate, oForm.dueDateFrom, oForm.dueDateTo)
        && (!oForm.documentNo || oItem.docNo.includes(oForm.documentNo) || oItem.invoiceNo.includes(oForm.documentNo))
        && (!oForm.overDueDays || oItem.overdueDays > Number(oForm.overDueDays))
        && (!oForm.referenceNo || oItem.referenceNo.includes(oForm.referenceNo))
      );

      this.byId("idOpenItemsTable").removeSelections(true);
      oUi.setProperty("/results", aResults);
      oUi.setProperty("/resultCount", aResults.length);
      oUi.setProperty("/selectedCount", 0);
      oUi.setProperty("/searched", true);
    },

    onPaymentTypeChange(oEvent) {
      const sType = oEvent.getSource().getSelectedKey();
      const oUi = this.getView().getModel("ui");
      const oOptions = this.getView().getModel("options");
      const bSettlement = sType === "SETTLEMENT_WITH_PAYMENT" || sType === "SETTLEMENT_WITHOUT_PAYMENT";
      const aDocumentTypes = bSettlement
        ? oOptions.getProperty("/settlementDocumentTypes") || []
        : oOptions.getProperty(`/documentTypesByPaymentType/${sType}`) || [];

      oOptions.setProperty("/documentTypes", aDocumentTypes);
      this.getView().getModel("form").setProperty("/documentTypes", []);
      const bAdvancePayment = ["ADVANCE", "RESIDUAL_ADVANCE"].includes(sType);
      oUi.setProperty("/showSettlementCriteria", bSettlement);
      oUi.setProperty("/showStandardPaymentFields", !bAdvancePayment);
      oUi.setProperty("/showAdvancePaymentFields", bAdvancePayment);
      oUi.setProperty("/searched", false);
      oUi.setProperty("/results", []);
      oUi.setProperty("/resultCount", 0);
      oUi.setProperty("/selectedCount", 0);
    },

    onSelectionChange(oEvent) {
      const iCount = oEvent.getSource().getSelectedContexts().length;

      this.getView().getModel("ui").setProperty("/selectedCount", iCount);
    },

    onNext() {
      const bAdvancePayment = ["ADVANCE", "RESIDUAL_ADVANCE"].includes(
        this.getView().getModel("form").getProperty("/paymentType")
      );
      const aItems = bAdvancePayment ? [] : this.byId("idOpenItemsTable")
        .getSelectedContexts()
        .map((oContext) => ({ ...oContext.getObject() }));

      this._setSelected(aItems);
      this.getView().getModel("ui").setProperty("/step", 2);
    },

    onBack() {
      this.getView().getModel("ui").setProperty("/step", 1);
    },

    onDeleteItem(oEvent) {
      const oUi = this.getView().getModel("ui");
      const sId = oEvent.getSource().getBindingContext("ui").getProperty("id");
      const aKept = oUi.getProperty("/selected").filter((oItem) => oItem.id !== sId);

      this.byId("idOpenItemsTable").getItems().forEach((oItem) => {
        if (oItem.getBindingContext("ui").getProperty("id") === sId) {
          oItem.setSelected(false);
        }
      });

      this._setSelected(aKept);
      oUi.setProperty("/selectedCount", aKept.length);

      if (!aKept.length) {
          oUi.setProperty("/step", 1);
      }
    },

    onSelectedUpdate(oEvent) {
      oEvent.getSource().getItems().forEach((oItem) => {
        oItem.toggleStyleClass("dpTotalRow", !!oItem.getBindingContext("ui").getProperty("isTotal"));
      });
    },

    onResetForm() {
      this._resetForm();
      this._resetUi();
    },

    onNavBack() {
      this.getRouter().navTo("RoutePayments");
    },

    onCancel() {
      this.getRouter().navTo("RoutePayments");
    }
  });
});
