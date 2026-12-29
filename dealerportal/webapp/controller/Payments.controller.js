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

  function mapPayment(payment) {
    var documents = Array.isArray(payment.documents) ? payment.documents : [];
    var submittedOn = toDate(payment.submittedOn);
    var paymentDate = toDate(payment.paymentDate);
    var status = payment.status || "";
    return Object.assign({}, payment, {
      id: payment.refNo || payment.ID || payment.id || "",
      customer: payment.customerId || payment.customer_ID || payment.Customer_ID || payment.customer || payment.customerName || "",
      customerRaw: payment.customerId || payment.customer_ID || payment.Customer_ID || payment.customer || payment.customerName || "",
      paymentTypeKey: payment.paymentTypeCode || payment.paymentType_code || payment.PaymentType_code || payment.paymentType || "",
      paymentTypeRaw: payment.paymentTypeCode || payment.paymentType_code || payment.PaymentType_code || payment.paymentType || "",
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

  function createInvoiceItems() {
    return [
      { docTypeName: "Invoice", docNo: "0900113433", docType: "RV", invoiceNo: "0900113433", docDate: "9/24/2024", dueDate: "10/24/2024", paymentTerm: "C030", docAmount: 566400, balanceAmount: 566400, overdue: true, referenceNo: "E24AC22161000009", remarks: "", tds: 0, baseForTds: 0, tdsAmount: 0, balancePayable: 566400 },
      { docTypeName: "Invoice", docNo: "0900113445", docType: "RV", invoiceNo: "0900113445", docDate: "2/19/2025", dueDate: "3/21/2025", paymentTerm: "C030", docAmount: 47369, balanceAmount: 47369, overdue: true, referenceNo: "E36A125101000095", remarks: "", tds: 0, baseForTds: 0, tdsAmount: 0, balancePayable: 47369 }
    ];
  }

  function createMockPayment(iIndex, sStatus) {
    var sId = "PAY-2026-001" + String(284 - iIndex).padStart(3, "0");
    var oPayment = {
      id: sId,
      customer: "CH_JAVA",
      submittedOn: "2026-10-28",
      submittedAt: "28 Oct 2026, 11:42 AM",
      submittedBy: "Dealer User",
      paymentType: iIndex % 2 ? "Settlement with Payment" : "Settlement without Payment",
      instrumentType: "NEFT",
      instrumentNo: "HDFC458921",
      paymentDate: "2026-10-27",
      paymentDateDisplay: "27 Oct 2026",
      amount: 613769,
      docCount: 2,
      linkedInvoices: "2 documents",
      instrumentDetails: "NEFT · HDFC458921",
      status: sStatus,
      detailStatus: sStatus === "Pending" ? "Pending ITC Finance" : sStatus,
      detailStatusState: sStatus === "Approved" ? "Success" : (sStatus === "Rejected" ? "Error" : "Warning"),
      lastUpdated: "2025-12-08",
      attachment: "Bank_PayinSlip.pdf",
      invoices: createInvoiceItems()
    };
    oPayment.invoices.push({
      docTypeName: "Total",
      docNo: "",
      docType: "",
      invoiceNo: "",
      docDate: "",
      dueDate: "",
      paymentTerm: "",
      docAmount: 613769,
      balanceAmount: 613769,
      overdue: false,
      referenceNo: "",
      remarks: "",
      tds: 0,
      baseForTds: 0,
      tdsAmount: 0,
      balancePayable: 613769,
      isTotal: true
    });
    return oPayment;
  }

  function escapePdfText(sText) {
    return String(sText || "")
      .replace(/[^\x20-\x7E]/g, "?")
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");
  }

  function createPaymentReferencePdf(oPayment) {
    var aLines = [
      "ITC Limited",
      "PAYMENT REFERENCE",
      "",
      "Payment / Adjustment Ref.No: " + oPayment.id,
      "Customer: CH.Java & Company",
      "Payment Date: 27 Oct 2026",
      "Payment Type: " + oPayment.paymentType,
      "Instrument: " + oPayment.instrumentType + " - " + oPayment.instrumentNo,
      "Total Amount: INR " + Number(oPayment.amount).toLocaleString("en-IN"),
      "Payment Status: " + oPayment.status,
      "",
      "Linked Invoices",
      "0900113433     566,400",
      "0900113445      47,369",
      "",
      "This is a development preview generated from local mock payment data."
    ];
    var aCommands = ["BT", "/F1 18 Tf", "50 770 Td", "(" + escapePdfText(aLines[0]) + ") Tj", "/F1 14 Tf"];
    aLines.slice(1).forEach(function (sLine) {
      aCommands.push("0 -28 Td");
      if (sLine) {
        aCommands.push("(" + escapePdfText(sLine) + ") Tj");
      }
    });
    aCommands.push("ET");
    var sStream = aCommands.join("\n");
    var aObjects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      "<< /Length " + sStream.length + " >>\nstream\n" + sStream + "\nendstream"
    ];
    var sPdf = "%PDF-1.4\n";
    var aOffsets = [0];
    aObjects.forEach(function (sObject, iIndex) {
      aOffsets.push(sPdf.length);
      sPdf += (iIndex + 1) + " 0 obj\n" + sObject + "\nendobj\n";
    });
    var iXrefOffset = sPdf.length;
    sPdf += "xref\n0 " + (aObjects.length + 1) + "\n0000000000 65535 f \n";
    aOffsets.slice(1).forEach(function (iOffset) {
      sPdf += String(iOffset).padStart(10, "0") + " 00000 n \n";
    });
    sPdf += "trailer\n<< /Size " + (aObjects.length + 1) + " /Root 1 0 R >>\nstartxref\n" + iXrefOffset + "\n%%EOF";
    return sPdf;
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
        statuses: [
          { key: "Approved", name: "Approved" },
          { key: "Pending", name: "Pending" },
          { key: "Rejected", name: "Rejected" }
        ]
      }), "payments");
      this.getView().setModel(new JSONModel(this._getDefaultFilters()), "filter");
      this._aCustomerOptions = [];
      this._aPaymentTypeOptions = [];
      this._loadCustomers();
      this.getRouter().getRoute("RoutePayments").attachPatternMatched(this._onRouteMatched, this);
    },

    _onRouteMatched() {
      this._loadPayments();
      this._loadPaymentTypes();
      this._applyFilters();
    },

    _loadCustomers() {
      return LoggedInCustomer.loadV2(this.getOwnerComponent()).then((oResult) => {
        this._sLoggedInCustomerId = oResult.customerId;
        this._aCustomerOptions = oResult.customers;
        this.getView().getModel("payments").setProperty("/customers", this._aCustomerOptions);
        this._applyPaymentLookups();
        this._applyFilters();
      }).catch((oError) => {
        console.error("Unable to load payment customers", oError);
        MessageToast.show("Unable to load customers");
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
      var aServerFilters = [];
      if (oFilterData.customer) {
        aServerFilters.push(new Filter("customer", FilterOperator.EQ, String(oFilterData.customer).trim()));
      }
      if (oFilterData.paymentType) {
        aServerFilters.push(new Filter("paymentTypeCode", FilterOperator.EQ, oFilterData.paymentType));
      }
      if (oFilterData.search) {
        aServerFilters.push(new Filter("refNo", FilterOperator.Contains, String(oFilterData.search).trim()));
      }
      this._activeServerFilters = aServerFilters;
      oView.setBusy(true);
      oFinanceModel.read("/Payments", {
        headers: {
            "x-erp": sErp
        },
        filters: this._activeServerFilters,
        success: function (oData) {
          var aRows = (oData.results || (oData.d && oData.d.results) || []).map(mapPayment);
          var oModel = oView.getModel("payments");
          oModel.setProperty("/payments", aRows);
          this._applyPaymentLookups();
          this._applyFilters();
          oView.setBusy(false);
        }.bind(this),
        error: function (oError) {
          console.error("Failed to load payments", oError);
          MessageToast.show("Unable to load payments");
          oView.setBusy(false);
        }
      });
    },

    _loadPaymentTypes() {
      var oFinanceModel = this.getOwnerComponent().getModel("paymentFinanceOdataModel");
      if (!oFinanceModel) {
        MessageToast.show("Unable to load payment types");
        return;
      }
      oFinanceModel.read("/PaymentTypes", {
        success: function (oData) {
          var aData = oData.results || (oData.d && oData.d.results) || [];
          this._aPaymentTypeOptions = aData
            .filter(function (oType) { return oType.active !== false; })
            .map(function (oType) {
              var sCode = String(oType.code || "").trim();
              var sDescription = String(oType.description || "").trim();
              return sCode && sDescription ? { key: sCode, name: sDescription } : null;
            })
            .filter(Boolean);
          this.getView().getModel("payments").setProperty("/paymentTypes", this._aPaymentTypeOptions);
          this._applyPaymentLookups();
          this._applyFilters();
        }.bind(this),
        error: function (oError) {
          console.error("Unable to load payment filter types", oError);
          MessageToast.show("Unable to load payment types");
        }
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
        var sType = String(oRow.paymentTypeRaw || "").trim();
        var oPaymentType = this._aPaymentTypeOptions.find(function (oOption) {
          return oOption.key.toLowerCase() === sType.toLowerCase()
            || oOption.name.toLowerCase() === sType.toLowerCase();
        });
        return Object.assign({}, oRow, {
          customer: oCustomer ? oCustomer.key : sCustomer,
          paymentTypeKey: oPaymentType ? oPaymentType.key : sType,
          paymentType: oPaymentType ? oPaymentType.name : sType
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
        status: "",
        search: ""
      };
    },

    _applyFilters() {
      var oData = this.getView().getModel("filter").getData();
      var aFilters = [];
      if (oData.tab !== "all") {
        aFilters.push(new Filter("status", FilterOperator.EQ, oData.tab));
      }
      [
        ["customer", oData.customer],
        ["paymentTypeKey", oData.paymentType],
        ["submittedOn", oData.submittedDate],
        ["paymentDate", oData.paymentDate],
        ["status", oData.status]
      ].forEach(function (aFilter) {
        if (aFilter[1]) {
          aFilters.push(new Filter(aFilter[0], FilterOperator.EQ, aFilter[1]));
        }
      });
      if (oData.search) {
        aFilters.push(new Filter("id", FilterOperator.Contains, oData.search));
      }
      var oTable = this.byId("idPaymentsTable");
      var oBinding = oTable && oTable.getBinding("items");
      if (oBinding) {
        oBinding.filter(aFilters);
      }
    },

    onTabSelect(oEvent) {
      var oModel = this.getView().getModel("filter");
      oModel.setProperty("/tab", oEvent.getParameter("key"));
      oModel.setProperty("/status", "");
      this._applyFilters();
    },

    onMobileTabSelect(oEvent) {
      var oModel = this.getView().getModel("filter");
      oModel.setProperty("/tab", oEvent.getSource().getSelectedKey());
      oModel.setProperty("/status", "");
      this._applyFilters();
    },

    onSearch(oEvent) {
      var sQuery = oEvent.getParameter("query");
      if (sQuery === undefined) {
        sQuery = oEvent.getParameter("newValue");
      }
      if (sQuery === undefined && oEvent.getSource().getValue) {
        sQuery = oEvent.getSource().getValue();
      }
      this.getView().getModel("filter").setProperty("/search", String(sQuery || "").trim());
      this._loadPayments();
      this._applyFilters();
    },

    onApplyFilter() {
      this._loadPayments();
      this._applyFilters();
    },

    onResetFilter() {
      this.getView().getModel("filter").setData(this._getDefaultFilters());
      this._loadPayments();
      var oSearch = this.byId("idPaymentsSearch");
      if (oSearch) {
        oSearch.setValue("");
      }
      this._applyFilters();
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
      if (this._sPaymentReferenceUrl) {
        URL.revokeObjectURL(this._sPaymentReferenceUrl);
      }
      var sPdf = createPaymentReferencePdf(oPayment);
      this._sPaymentReferenceUrl = URL.createObjectURL(new Blob([sPdf], { type: "application/pdf" }));
      this.getView().getModel("payments").setProperty("/previewTitle", "Payment Reference - " + oPayment.id);
      this.getView().getModel("payments").setProperty("/previewSource", this._sPaymentReferenceUrl);
      this.byId("paymentReferencePreviewDialog").open();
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
