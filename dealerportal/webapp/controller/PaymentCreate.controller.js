sap.ui.define([
  "com/itc/dealerportal/controller/BaseController",
  "sap/ui/model/json/JSONModel",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/ui/core/format/DateFormat",
  "sap/m/MessageToast"
], (BaseController, JSONModel, Filter, FilterOperator, DateFormat, MessageToast) => {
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

      this._loadOptions();
      this._loadCustomers();
      this._loadPaymentTypes();
    },

    _onRouteMatched() {
      this._resetForm();
      this._resetUi();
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
      this._clearRequiredValueStates();
    },

    _clearRequiredValueStates() {
      [
        "idCustomer", "idPaymentType", "idInstrumentType", "idDraweeBank", "idInstrumentNo",
        "idInstrumentAmount", "idPaymentDate", "idAdvanceInstrumentType", "idAdvanceDraweeBank",
        "idAdvanceInstrumentNo", "idAdvanceInstrumentAmount", "idAdvancePaymentDate", "idAdvanceBusinessArea"
      ].forEach((sId) => {
        const oControl = this.byId(sId);
        if (oControl) {
          oControl.setValueState("None");
          oControl.setValueStateText("");
        }
      });
    },

    _resetUi() {
      this.getView().getModel("ui").setData(this._getDefaultUi());
    },

    _loadOptions() {
      const oOptions = this.getView().getModel("options");
      return oOptions
        .loadData(sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/paymentCreate.json"))
        .then(() => {
          // The finance endpoint loads in parallel; don't let this mock-data
          // request clear types that already arrived from the service.
          if (!this._bPaymentTypesLoaded) {
            oOptions.setProperty("/paymentTypes", []);
          }
        })
        .catch(() => MessageToast.show("Unable to load payment options"));
    },

    _loadCustomers() {
      const oRequest = new JSONModel();
      return oRequest.loadData(
        "/pspd_routing/odata/v4/zdealerportal/Customers",
        null,
        true,
        "GET",
        false,
        false,
        { Accept: "application/json" }
      ).then(() => {
        const oData = oRequest.getData();
        const aCustomers = (Array.isArray(oData) ? oData : (oData.value || []))
          .map((oCustomer) => {
            const sId = String(oCustomer.Customer_ID || "").trim();
            const sName = String(oCustomer.Customer_Name || "").trim();
            return sId && sName ? { key: sId, name: sName } : null;
          })
          .filter(Boolean);
        this.getView().getModel("options").setProperty("/customers", aCustomers);
      }).catch((oError) => {
        console.error("Unable to load customers", oError);
        MessageToast.show("Unable to load customers");
      });
    },

    _loadPaymentTypes() {
      const oODataModel = this.getOwnerComponent().getModel("paymentFinanceOdataModel");
      if (!oODataModel) {
        return this._loadPaymentTypesV4();
      }

      return new Promise((resolve) => {
        oODataModel.read("/PaymentTypes", {
          success: (oData) => {
            const aResults = oData.results || (oData.d && oData.d.results) || [];
            this._setPaymentTypes(aResults);
            resolve();
          },
          error: (oError) => {
            console.warn("Finance V2 PaymentTypes request failed; trying V4", oError);
            this._loadPaymentTypesV4().then(resolve);
          }
        });
      });
    },

    _loadPaymentTypesV4() {
      const oRequest = new JSONModel();
      return oRequest.loadData(
        "/pspd_routing/odata/v4/finance/PaymentTypes",
        null,
        true,
        "GET",
        false,
        false,
        { Accept: "application/json" }
      ).then(() => {
        const oData = oRequest.getData();
        this._setPaymentTypes(oData.value || oData.results || (oData.d && oData.d.results) || []);
      }).catch((oError) => {
        console.error("Unable to load finance payment types", oError);
        MessageToast.show("Unable to load payment types");
      });
    },

    _setPaymentTypes(aPaymentTypes) {
      const aActivePaymentTypes = (Array.isArray(aPaymentTypes) ? aPaymentTypes : [])
        .filter((oType) => {
          const vActive = oType.active !== undefined ? oType.active : oType.Active;
          return vActive !== false && vActive !== "false" && vActive !== 0 && vActive !== "0";
        })
        .map((oType) => {
          const sCode = String(oType.code || oType.Code || "").trim();
          const sDescription = String(oType.description || oType.Description || "").trim();
          return sCode && sDescription ? { key: sCode, name: sDescription } : null;
        })
        .filter(Boolean);
      this._bPaymentTypesLoaded = true;
      this.getView().getModel("options").setProperty("/paymentTypes", aActivePaymentTypes);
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

    _validateRequiredFields(aFields) {
      let bValid = true;
      let oFirstInvalid = null;

      aFields.forEach((oField) => {
        const oControl = this.byId(oField.id);
        const bFieldValid = oField.isValid
          ? oField.isValid(oField.value)
          : oField.value !== null && oField.value !== undefined && String(oField.value).trim() !== "";

        oControl.setValueState(bFieldValid ? "None" : "Error");
        oControl.setValueStateText(bFieldValid ? "" : "This field is required.");
        if (!bFieldValid) {
          bValid = false;
          oFirstInvalid = oFirstInvalid || oControl;
        }
      });

      if (oFirstInvalid) {
        oFirstInvalid.focus();
        MessageToast.show("Complete the required fields before continuing.");
      }

      return bValid;
    },

    _validateCustomerAndPaymentType() {
      const oForm = this.getView().getModel("form").getData();
      return this._validateRequiredFields([
        { id: "idCustomer", value: oForm.customer },
        { id: "idPaymentType", value: oForm.paymentType }
      ]);
    },

    onRequiredFieldChange(oEvent) {
      const oControl = oEvent.getSource();
      const vValue = oControl.getDateValue
        ? oControl.getDateValue()
        : (oControl.getSelectedKey ? oControl.getSelectedKey() : oControl.getValue());
      const bAmountField = /InstrumentAmount$/.test(oControl.getId());
      const bValid = bAmountField
        ? Number.isFinite(Number(vValue)) && Number(vValue) > 0
        : vValue !== null && vValue !== undefined && String(vValue).trim() !== "";

      if (bValid) {
        oControl.setValueState("None");
        oControl.setValueStateText("");
      }
    },

    _loadFilteredPaymentsOData(oForm) {
      const oODataModel = this.getOwnerComponent().getModel("paymentFinanceV4OdataModel");
      if (!oODataModel) {
        console.error("Payment Finance OData V4 model is not configured");
        return Promise.resolve([]);
      }

      const aFilters = [
        new Filter("customer", FilterOperator.EQ, oForm.customer),
        new Filter("paymentTypeCode", FilterOperator.EQ, oForm.paymentType)
      ];
      const oBinding = oODataModel.bindList("/payments", null, null, aFilters);
      return oBinding.requestContexts(0, 100).then((aContexts) => {
        const aPayments = aContexts.map((oContext) => oContext.getObject());
        console.log("Filtered payments API response:", aPayments);
        return aPayments;
      }).catch((oError) => {
        console.error("Unable to load filtered payments", oError);
        MessageToast.show("Unable to load filtered payments");
        return [];
      }).finally(() => oBinding.destroy());
    },

    onSearch() {
      if (!this._validateCustomerAndPaymentType()) {
        return;
      }

      const oForm = this.getView().getModel("form").getData();
      this._loadFilteredPaymentsOData(oForm);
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
      this.onRequiredFieldChange(oEvent);
      const sType = oEvent.getSource().getSelectedKey();
      const oUi = this.getView().getModel("ui");
      const oOptions = this.getView().getModel("options");
      const bSettlement = sType === "SETTLE_WITH_PAY" || sType === "SETTLE_WITHOUT_PAY";
      const sDocumentTypeKey = sType === "RESIDUAL_ADV" ? "RESIDUAL_ADVANCE" : sType;
      const aDocumentTypes = bSettlement
        ? oOptions.getProperty("/settlementDocumentTypes") || []
        : oOptions.getProperty(`/documentTypesByPaymentType/${sDocumentTypeKey}`) || [];

      oOptions.setProperty("/documentTypes", aDocumentTypes);
      this.getView().getModel("form").setProperty("/documentTypes", []);
      const bAdvancePayment = this._isAdvancePayment(sType);
      oUi.setProperty("/showSettlementCriteria", bSettlement);
      oUi.setProperty("/showStandardPaymentFields", !bAdvancePayment);
      oUi.setProperty("/showAdvancePaymentFields", bAdvancePayment);
      oUi.setProperty("/searched", false);
      oUi.setProperty("/results", []);
      oUi.setProperty("/resultCount", 0);
      oUi.setProperty("/selectedCount", 0);
    },

    _isAdvancePayment(sType) {
      return sType === "ADVANCE" || sType === "RESIDUAL_ADV";
    },

    onSelectionChange(oEvent) {
      const iCount = oEvent.getSource().getSelectedContexts().length;

      this.getView().getModel("ui").setProperty("/selectedCount", iCount);
    },

    onNext() {
      if (!this._validateCustomerAndPaymentType()) {
        return;
      }

      const bAdvancePayment = this._isAdvancePayment(
        this.getView().getModel("form").getProperty("/paymentType")
      );
      const aItems = bAdvancePayment ? [] : this.byId("idOpenItemsTable")
        .getSelectedContexts()
        .map((oContext) => ({ ...oContext.getObject() }));

      if (!bAdvancePayment && !aItems.length) {
        MessageToast.show("Select at least one document before continuing.");
        return;
      }

      this._setSelected(aItems);
      this.getView().getModel("ui").setProperty("/step", 2);
    },

    onSubmit() {
      const oForm = this.getView().getModel("form").getData();
      const bAdvancePayment = this._isAdvancePayment(oForm.paymentType);
      const aFields = [
        { id: bAdvancePayment ? "idAdvanceInstrumentType" : "idInstrumentType", value: oForm.instrumentType },
        { id: bAdvancePayment ? "idAdvanceDraweeBank" : "idDraweeBank", value: oForm.draweeBank },
        { id: bAdvancePayment ? "idAdvanceInstrumentNo" : "idInstrumentNo", value: oForm.instrumentNo },
        {
          id: bAdvancePayment ? "idAdvanceInstrumentAmount" : "idInstrumentAmount",
          value: oForm.instrumentAmount,
          isValid: (vValue) => Number.isFinite(Number(vValue)) && Number(vValue) > 0
        },
        { id: bAdvancePayment ? "idAdvancePaymentDate" : "idPaymentDate", value: oForm.paymentDate }
      ];

      if (bAdvancePayment) {
        aFields.push({ id: "idAdvanceBusinessArea", value: oForm.businessArea });
      }

      if (this._validateRequiredFields(aFields)) {
        MessageToast.show("Payment details are ready for submission.");
      }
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
