sap.ui.define([
  "com/itc/dealerportal/controller/BaseController",
  "sap/ui/model/json/JSONModel",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/m/MessageToast",
  "com/itc/dealerportal/utils/service/LoggedInCustomer"
], (BaseController, JSONModel, Filter, FilterOperator, MessageToast, LoggedInCustomer) => {
  "use strict";

  function toDate(value) {
    if (!value) {
      return "";
    }
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return [
        value.getFullYear(),
        String(value.getMonth() + 1).padStart(2, "0"),
        String(value.getDate()).padStart(2, "0")
      ].join("-");
    }
    var sValue = String(value);
    var aODataDate = sValue.match(/^\/Date\((\d+)/);
    if (aODataDate) {
      return toDate(new Date(Number(aODataDate[1])));
    }
    var aIsoDate = sValue.match(/^(\d{4}-\d{2}-\d{2})/);
    return aIsoDate ? aIsoDate[1] : "";
  }

  function toDisplayText(value) {
    if (value == null) {
      return "";
    }
    if (typeof value !== "object") {
      return String(value).trim();
    }
    var aTextProperties = ["description", "name", "text", "value", "title"];
    for (var i = 0; i < aTextProperties.length; i += 1) {
      var vText = value[aTextProperties[i]];
      if (vText != null && vText !== value) {
        var sText = toDisplayText(vText);
        if (sText) {
          return sText;
        }
      }
    }
    return "";
  }

  function mapPayment(payment) {
    var documents = Array.isArray(payment.documents) ? payment.documents : [];
    var submittedOn = toDate(payment.submittedOn);
    var paymentDate = toDate(payment.paymentDate);
    var status = payment.status || "";
    var sPaymentType = toDisplayText(payment.paymentTypeCode || payment.paymentType_code
      || payment.PaymentType_code || payment.paymentType);
    return Object.assign({}, payment, {
      id: payment.refNo || payment.ID || payment.id || "",
      customer: payment.customerId || payment.customer_ID || payment.Customer_ID || payment.customer || payment.customerName || "",
      customerRaw: payment.customerId || payment.customer_ID || payment.Customer_ID || payment.customer || payment.customerName || "",
      paymentTypeKey: sPaymentType,
      paymentTypeRaw: sPaymentType,
      paymentType: sPaymentType,
      submittedOn: submittedOn,
      submittedAt: submittedOn,
      paymentDate: paymentDate,
      paymentDateDisplay: paymentDate,
      instrumentNo: payment.instrumentUtrNo || payment.instrumentNo || "",
      amount: Number(payment.amount) || 0,
      docCount: payment.documentCount == null ? documents.length : Number(payment.documentCount),
      linkedInvoices: documents.length + (documents.length === 1 ? " document" : " documents"),
      instrumentDetails: [payment.instrumentType, payment.instrumentUtrNo || payment.instrumentNo].filter(Boolean).join(" · "),
      detailStatus: status === "Pending" ? "Pending ITC Finance" : status,
      detailStatusState: status === "Approved" ? "Success" : (status === "Rejected" ? "Error" : "Warning"),
      lastUpdated: toDate(payment.lastUpdated),
      attachment: documents.map(function (document) { return document.fileName; }).filter(Boolean).join(", "),
      documents: documents,
      invoices: Array.isArray(payment.invoices) ? payment.invoices : []
    });
  }

  function getODataResults(oData) {
    if (Array.isArray(oData)) {
      return oData;
    }
    if (oData && typeof oData === "object") {
      if (Array.isArray(oData.results)) {
        return oData.results;
      }
      if (Array.isArray(oData.value)) {
        return oData.value;
      }
      if (oData.d) {
        return getODataResults(oData.d);
      }
      if (oData.data) {
        return getODataResults(oData.data);
      }
    }
    return [];
  }

  return BaseController.extend("com.itc.dealerportal.controller.Payments", {
    onInit() {
      this.getView().setModel(new JSONModel({
        payments: [],
        selectedPayment: null,
        detailTitle: "",
        previewTitle: "",
        previewSource: "",
        customers: [],
        paymentTypes: [],
        statuses: []
      }), "payments");
      this.getView().setModel(new JSONModel(this._getDefaultFilters()), "filter");
      this._aCustomerOptions = [];
      this._aPaymentTypeOptions = [];
      this.getRouter().getRoute("RoutePayments").attachPatternMatched(this._onRouteMatched, this);
      this._pCustomersLoaded = this._loadCustomers();
    },

    _onRouteMatched() {
      this.getView().getModel("payments").setProperty("/payments", []);
      this._loadPaymentTypes();
      this._loadPayments();
    },

    _loadCustomers() {
      return LoggedInCustomer.loadV2(this.getOwnerComponent()).then((oResult) => {
        this._sLoggedInCustomerId = oResult.customerId;
        this._aCustomerOptions = oResult.customers;
        this.getView().getModel("payments").setProperty("/customers", this._aCustomerOptions);
        this._applyPaymentLookups();
      }).catch((oError) => {
        console.error("Unable to load payment customers", oError);
        MessageToast.show("Unable to load customers");
        throw oError;
      });
    },

    _loadPayments() {
      var oView = this.getView();
      var oAuthorizationModel = this.getOwnerComponent().getModel("authorizationModel");
      var sErp = oAuthorizationModel.getProperty("/selectedErp");
      var oFinanceModel = this.getOwnerComponent().getModel("paymentFinanceOdataModel");
      if (!oFinanceModel) {
        MessageToast.show("Unable to load payments");
        return;
      }
      var oFilterData = oView.getModel("filter").getData();
      var sCustomerId = String(oFilterData.customer || "").trim();
      var aServerFilters = [];
      if (sCustomerId) {
        aServerFilters.push(new Filter("customer", FilterOperator.EQ, sCustomerId));
      }
      if (oFilterData.paymentType) {
        var oSelectedType = this._aPaymentTypeOptions.find(function (oType) {
          return oType.key === oFilterData.paymentType;
        });
        aServerFilters.push(new Filter("paymentType", FilterOperator.EQ, oSelectedType ? oSelectedType.name : oFilterData.paymentType));
      }
      if (oFilterData.submittedDate) {
        aServerFilters.push(new Filter("submittedOn", FilterOperator.EQ, new Date(oFilterData.submittedDate + "T00:00:00")));
      }
      if (oFilterData.paymentDate) {
        aServerFilters.push(new Filter("paymentDate", FilterOperator.EQ, new Date(oFilterData.paymentDate + "T00:00:00")));
      }
      var sStatus = oFilterData.status || (oFilterData.tab !== "all" ? oFilterData.tab : "");
      if (sStatus) {
        aServerFilters.push(new Filter("status", FilterOperator.EQ, sStatus));
      }
      this._activeServerFilters = aServerFilters;
      var iRequestId = (this._iPaymentsRequestId || 0) + 1;
      this._iPaymentsRequestId = iRequestId;
      oFinanceModel.read("/Payments", {
        filters: this._activeServerFilters,
        headers: sErp ? { "x-erp": sErp } : {},
        success: function (oData) {
          if (iRequestId !== this._iPaymentsRequestId) {
            return;
          }
          var vRows = getODataResults(oData);
          var aRows = (Array.isArray(vRows) ? vRows : []).map(mapPayment);
          var oModel = oView.getModel("payments");
          oModel.setProperty("/payments", aRows);
          var mStatuses = {};
          aRows.forEach(function (oPayment) {
            var sStatusValue = toDisplayText(oPayment.status);
            if (sStatusValue) {
              mStatuses[sStatusValue] = true;
            }
          });
          oModel.setProperty("/statuses", Object.keys(mStatuses).map(function (sStatus) {
            return { key: sStatus, name: sStatus };
          }));
          this._applyPaymentLookups();
        }.bind(this),
        error: function (oError) {
          if (iRequestId !== this._iPaymentsRequestId) {
            return;
          }
          console.error("Failed to load Payments", oError);
          oView.getModel("payments").setProperty("/payments", []);
          MessageToast.show("Unable to load payments");
        }.bind(this)
      });
    },

    _loadPaymentTypes() {
      var oFinanceModel = this.getOwnerComponent().getModel("paymentFinanceOdataModel");
      if (!oFinanceModel) {
        console.error("Payment Finance OData V2 model is not configured");
        this.getView().getModel("payments").setProperty("/paymentTypes", []);
        return;
      }

      oFinanceModel.read("/PaymentTypes", {
        success: function (oData) {
          var aData = getODataResults(oData);
          this._aPaymentTypeOptions = aData
            .filter(function (oType) { return oType.active !== false; })
            .map(function (oType) {
              var sCode = toDisplayText(oType.code);
              var sDescription = toDisplayText(oType.description);
              return sCode && sDescription ? { key: sCode, name: sDescription } : null;
            })
            .filter(Boolean);
          this.getView().getModel("payments").setProperty("/paymentTypes", this._aPaymentTypeOptions);
          this._applyPaymentLookups();
        }.bind(this),
        error: function (oError) {
          this._aPaymentTypeOptions = [];
          this.getView().getModel("payments").setProperty("/paymentTypes", []);
          console.error("Unable to load payment filter types", oError);
          MessageToast.show("Unable to load payment types");
        }.bind(this)
      });
    },

    _applyPaymentLookups() {
      var oModel = this.getView().getModel("payments");
      var aRows = oModel.getProperty("/payments") || [];
      var aNormalizedRows = aRows.map(function (oRow) {
        var sCustomer = String(oRow.customerRaw || "").trim();
        var oCustomer = this._aCustomerOptions.find(function (oOption) {
          return oOption.key.toLowerCase() === sCustomer.toLowerCase()
            || oOption.name.toLowerCase() === sCustomer.toLowerCase();
        });
        var sType = toDisplayText(oRow.paymentTypeRaw);
        var oPaymentType = this._aPaymentTypeOptions.find(function (oOption) {
          var sName = toDisplayText(oOption.name).toLowerCase();
          return oOption.key.toLowerCase() === sType.toLowerCase()
            || sName === sType.toLowerCase();
        });
        return Object.assign({}, oRow, {
          customer: oCustomer ? oCustomer.key : sCustomer,
          paymentTypeKey: oPaymentType ? oPaymentType.key : sType,
          paymentType: oPaymentType ? toDisplayText(oPaymentType.name) : sType
        });
      }.bind(this));
      oModel.setProperty("/payments", aNormalizedRows);
    },

    onCreatePayment() {
      this.getRouter().navTo("RoutePaymentCreate");
    },

    _getDefaultFilters() {
      return {
        tab: "all",
        customer: "",
        paymentType: "",
        submittedDate: null,
        paymentDate: null,
        status: ""
      };
    },

    onTabSelect(oEvent) {
      var oModel = this.getView().getModel("filter");
      oModel.setProperty("/tab", oEvent.getParameter("key"));
      oModel.setProperty("/status", "");
      this._loadPayments();
    },

    onMobileTabSelect(oEvent) {
      var oModel = this.getView().getModel("filter");
      oModel.setProperty("/tab", oEvent.getSource().getSelectedKey());
      oModel.setProperty("/status", "");
      this._loadPayments();
    },

    onSearch(oEvent) {
      var sQuery = oEvent.getParameter("query");
      if (sQuery === undefined) {
        sQuery = oEvent.getParameter("newValue");
      }
      if (sQuery === undefined && oEvent.getSource().getValue) {
        sQuery = oEvent.getSource().getValue();
      }
      var sReference = String(sQuery || "").trim();
      var oTable = this.byId("idPaymentsTable");
      var oBinding = oTable && oTable.getBinding("items");
      if (oBinding) {
        oBinding.filter(sReference
          ? [new Filter("id", FilterOperator.Contains, sReference)]
          : []);
      }
    },

    onApplyFilter() {
      this._loadPayments();
    },

    onCustomerFilterChange(oEvent) {
      var oItem = oEvent.getParameter("selectedItem");
      var sCustomerId = oItem ? oItem.getKey() : oEvent.getSource().getSelectedKey();
      this.getView().getModel("filter").setProperty("/customer", sCustomerId || "");
    },

    onResetFilter() {
      this.getView().getModel("filter").setData(this._getDefaultFilters());
      var oSearch = this.byId("idPaymentsSearch");
      if (oSearch) {
        oSearch.setValue("");
      }
      var oTable = this.byId("idPaymentsTable");
      var oBinding = oTable && oTable.getBinding("items");
      if (oBinding) {
        oBinding.filter([]);
      }
      this._loadPayments();
    },

    onPaymentReferencePress(oEvent) {
      var oPayment = oEvent.getSource().getBindingContext("payments").getObject();
      this.getView().getModel("payments").setProperty("/selectedPayment", oPayment);
      this.getView().getModel("payments").setProperty("/detailTitle", "Payment / Adjust Ref.No : " + oPayment.id);
      this.byId("paymentDetailsDialog").open();
    },

    onClosePaymentDetails() {
      this.byId("paymentDetailsDialog").close();
    },

    onAttachmentPress() {
      this.onDownloadPaymentReference();
    },

    onDownloadPaymentReference() {
      var oPayment = this.getView().getModel("payments").getProperty("/selectedPayment");
      if (!oPayment) {
        return;
      }
      var aDocuments = Array.isArray(oPayment.documents) ? oPayment.documents : [];
      var sDocumentUrl = oPayment.documentUrl || oPayment.attachmentUrl
        || (aDocuments.find(function (oDocument) {
          return oDocument.url || oDocument.downloadUrl;
        }) || {}).url
        || (aDocuments.find(function (oDocument) { return oDocument.downloadUrl; }) || {}).downloadUrl;
      if (!sDocumentUrl) {
        MessageToast.show("No payment document is available from the Finance API");
        return;
      }
      window.open(sDocumentUrl, "_blank", "noopener");
    },

    onClosePaymentReference() {
      this.byId("paymentReferencePreviewDialog").close();
    },

    onExport() {
      var oTable = this.byId("idPaymentsTable");
      var aSelectedItems = oTable ? oTable.getSelectedItems() : [];
      if (!aSelectedItems.length) {
        MessageToast.show("Select at least one payment to export");
        return;
      }
      var aPayments = aSelectedItems.map(function (oItem) {
        return oItem.getBindingContext("payments").getObject();
      });
      var aCsv = [["Payment / Adjustment Ref.No", "Submitted On", "Payment Type", "Instrument Type", "Instrument / UTR No.", "Payment Date", "Amount", "Documents", "Status", "Last Updated"]];
      aPayments.forEach(function (oPayment) {
        aCsv.push([oPayment.id, oPayment.submittedOn, oPayment.paymentType, oPayment.instrumentType, oPayment.instrumentNo, oPayment.paymentDate, oPayment.amount, oPayment.docCount, oPayment.status, oPayment.lastUpdated]);
      });
      var sCsv = aCsv.map(function (aRow) {
        return aRow.map(function (sValue) { return '"' + String(sValue).replace(/"/g, '""') + '"'; }).join(",");
      }).join("\r\n");
      var sUrl = URL.createObjectURL(new Blob([sCsv], { type: "text/csv;charset=utf-8" }));
      var oLink = document.createElement("a");
      oLink.href = sUrl;
      oLink.download = "submitted-payments.csv";
      oLink.click();
      URL.revokeObjectURL(sUrl);
    },

    onExit() {
      if (this._sPaymentReferenceUrl) {
        URL.revokeObjectURL(this._sPaymentReferenceUrl);
        this._sPaymentReferenceUrl = null;
      }
    }
  });
});
