sap.ui.define([
  "com/itc/dealerportal/controller/BaseController",
  "sap/ui/model/json/JSONModel",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/ui/core/format/DateFormat",
  "sap/m/MessageToast",
  "com/itc/dealerportal/utils/service/LoggedInCustomer"
], (BaseController, JSONModel, Filter, FilterOperator, DateFormat, MessageToast, LoggedInCustomer) => {
  "use strict";

  function toDate(value) {
    if (!value) {
      return "";
    }
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return DateFormat.getDateInstance({ pattern: "yyyy-MM-dd" }).format(value);
    }
    const aODataDate = String(value).match(/^\/Date\((\d+)/);
    const sValue = aODataDate ? new Date(Number(aODataDate[1])).toISOString() : String(value);
    const aIsoDate = sValue.match(/^(\d{4}-\d{2}-\d{2})/);
    return aIsoDate ? aIsoDate[1] : "";
  }

  function getODataResults(data) {
    if (Array.isArray(data)) {
      return data;
    }
    if (Array.isArray(data && data.results)) {
      return data.results;
    }
    if (Array.isArray(data && data.value)) {
      return data.value;
    }
    if (Array.isArray(data && data.d && data.d.results)) {
      return data.d.results;
    }
    return [];
  }

  function mapInvoice(invoice) {
    const balanceAmount = Number(invoice.balanceAmount) || 0;
    const overdueDays = Number(invoice.overdue) || 0;
    const partialSettlement = invoice.partialSettlement === true || invoice.partialSettlement === "true" || invoice.partialSettlement === "Yes";
    return Object.assign({}, invoice, {
      invoiceNo: invoice.invoiceNo || invoice.ID || "",
      customer: invoice.customer || invoice.customerName || "",
      customerId: invoice.customerId || invoice.customer_ID || invoice.Customer_ID || "",
      customerRaw: invoice.customerId || invoice.customer_ID || invoice.Customer_ID || invoice.customer || invoice.customerName || "",
      docDate: toDate(invoice.docDate),
      dueDate: toDate(invoice.dueDate),
      partialSettlement: partialSettlement ? "Yes" : "No",
      overdueDays: overdueDays,
      overdueFlag: overdueDays > 0,
      docAmount: Number(invoice.docAmount) || 0,
      balanceAmount: balanceAmount,
      balancePayable: invoice.balancePayable == null ? balanceAmount : Number(invoice.balancePayable),
      tds: Number(invoice.tds) || 0,
      baseForTds: Number(invoice.baseForTds) || 0,
      tdsAmount: Number(invoice.tdsAmount) || 0,
      referenceNo: invoice.referenceNo || "",
      remarks: invoice.remarks || "",
      status: invoice.status || (overdueDays > 0 ? "Overdue" : (balanceAmount === 0 ? "Paid" : "Open"))
    });
  }

  return BaseController.extend("com.itc.dealerportal.controller.InvoiceStatus", {

    onInit() {
      this.getView().setModel(new JSONModel({
        invoices: [],
        filterOptions: { customers: [], settlements: [], periods: [], statuses: [] }
      }), "invoice");
      this.getView().setModel(new JSONModel(this._getDefaultFilters()), "filter");
      this._aCustomerOptions = [];

      this.getRouter()
        .getRoute("RouteInvoiceStatus")
        .attachPatternMatched(this._onRouteMatched, this);
    },

    _onRouteMatched() {
      this.getView().getModel("invoice").setProperty("/invoices", []);
      this._loadCustomers();
      this._loadData();
    },

    _getDefaultFilters() {
      return {
        customer: "",
        settlement: "",
        submittedDate: null,
        period: "",
        status: "",
        search: ""
      };
    },

    _loadData() {
      const oView = this.getView();
      const oFinanceModel = this.getOwnerComponent().getModel("paymentFinanceOdataModel");
      if (!oFinanceModel) {
        MessageToast.show("Finance OData V2 model is not configured");
        return;
      }

      oView.setBusy(true);
      oFinanceModel.read("/getInvoiceStatuses", {
        success: (data) => {
        const aInvoiceData = getODataResults(data);
        const aInvoices = aInvoiceData.map(mapInvoice);
        const uniqueOptions = (sField) => Array.from(new Set(aInvoices.map((invoice) => invoice[sField]).filter(Boolean)))
          .map((value) => ({ key: value, name: value }));
        const oModel = oView.getModel("invoice");
        oModel.setData({
          invoices: aInvoices,
          filterOptions: {
            customers: this._aCustomerOptions,
            settlements: [
              { key: "Yes", name: "Partially settled" },
              { key: "No", name: "Not partially settled" }
            ],
            periods: [
              { key: "LAST_WEEK", name: "Last Week" },
              { key: "LAST_MONTH", name: "Last Month" },
              { key: "LAST_3_MONTHS", name: "Last 3 Months" },
              { key: "LAST_6_MONTHS", name: "Last 6 Months" }
            ],
            statuses: uniqueOptions("status")
          }
        });
        this._applyCustomerLookup();
        this._applyFilters();
        oView.setBusy(false);
      },
        error: (error) => {
          console.error("Failed to load customer ledger", error);
          MessageToast.show("Unable to load customer ledger");
          oView.getModel("invoice").setProperty("/invoices", []);
          oView.setBusy(false);
        }
      });
    },

    _loadCustomers() {
      return LoggedInCustomer.loadV2(this.getOwnerComponent()).then((oResult) => {
        this._sLoggedInCustomerId = oResult.customerId;
        this._aCustomerOptions = oResult.customers;
        const oInvoiceModel = this.getView().getModel("invoice");
        oInvoiceModel.setProperty("/filterOptions/customers", this._aCustomerOptions);
        this._applyCustomerLookup();
        this._applyFilters();
      }).catch((oError) => {
        console.error("Unable to load ledger customers", oError);
        MessageToast.show("Unable to load customers");
      });
    },

    _applyCustomerLookup() {
      const oInvoiceModel = this.getView().getModel("invoice");
      const aInvoices = oInvoiceModel.getProperty("/invoices");
      if (!Array.isArray(aInvoices)) {
        return;
      }
      const aNormalizedInvoices = aInvoices.map((oInvoice) => {
        const sCustomer = String(oInvoice.customerRaw || "").trim();
        const oCustomer = this._aCustomerOptions.find((oOption) =>
          oOption.key.toLowerCase() === sCustomer.toLowerCase()
          || oOption.name.toLowerCase() === sCustomer.toLowerCase()
        );
        return Object.assign({}, oInvoice, {
          customerId: oCustomer ? oCustomer.key : String(oInvoice.customerId || sCustomer),
          customerName: oCustomer ? oCustomer.name : (oInvoice.customerName || oInvoice.customer || sCustomer),
          customer: oCustomer ? oCustomer.name : (oInvoice.customer || oInvoice.customerName || sCustomer)
        });
      });
      oInvoiceModel.setProperty("/invoices", aNormalizedInvoices);
    },

    _getPeriodStart(sPeriod) {
      const oDate = new Date();

      if (sPeriod === "LAST_WEEK") {
        oDate.setDate(oDate.getDate() - 7);
      } else {
        oDate.setMonth(oDate.getMonth() - { LAST_MONTH: 1, LAST_3_MONTHS: 3, LAST_6_MONTHS: 6 }[sPeriod]);
      }
      return DateFormat.getDateInstance({ pattern: "yyyy-MM-dd" }).format(oDate);
    },

    _applyFilters() {
      const oData = this.getView().getModel("filter").getData();
      const aFilters = [];

      [
        ["customerId", oData.customer],
        ["partialSettlement", oData.settlement],
        ["docDate", oData.submittedDate],
        ["status", oData.status]
      ].forEach(([sPath, sValue]) => {
        if (sValue) {
          aFilters.push(new Filter(sPath, FilterOperator.EQ, sValue));
        }
      });

      if (oData.period) {
        aFilters.push(new Filter("docDate", FilterOperator.GE, this._getPeriodStart(oData.period)));
      }

      if (oData.search) {
        aFilters.push(new Filter([
          new Filter("invoiceNo", FilterOperator.Contains, oData.search),
          new Filter("docNo", FilterOperator.Contains, oData.search)
        ], false));
      }

      const oBinding = this.byId("idInvoiceTable").getBinding("items");
      if (oBinding) {
        oBinding.filter(aFilters);
      }
    },

    onSearch(oEvent) {
      this.getView().getModel("filter").setProperty("/search", oEvent.getParameter("newValue"));
      this._applyFilters();
    },

    onApplyFilter() {
      this._loadData();
    },

    onResetFilter() {
      this.getView().getModel("filter").setData(this._getDefaultFilters());
      this._loadData();
    },

    onExport() {
      const oTable = this.byId("idInvoiceTable");
      const aSelectedItems = oTable ? oTable.getSelectedItems() : [];
      if (!aSelectedItems.length) {
        MessageToast.show("Select at least one ledger entry to export");
        return;
      }

      const aHeaders = [
        "Invoice No.", "Customer", "Document No.", "Document Type Name", "Partial Settlement",
        "Document Type", "Document Date", "Due Date", "Payment Term", "Document Amount",
        "Balance Amount", "Overdue Days", "Reference No.", "Remarks", "TDS", "Base for TDS",
        "TDS Amount", "Balance Payable", "Status"
      ];
      const aRows = aSelectedItems.map((oItem) => {
        const oInvoice = oItem.getBindingContext("invoice").getObject();
        return [
          oInvoice.invoiceNo, oInvoice.customer, oInvoice.docNo, oInvoice.docTypeName,
          oInvoice.partialSettlement, oInvoice.docType, oInvoice.docDate, oInvoice.dueDate,
          oInvoice.paymentTerm, oInvoice.docAmount, oInvoice.balanceAmount, oInvoice.overdueDays,
          oInvoice.referenceNo, oInvoice.remarks, oInvoice.tds, oInvoice.baseForTds,
          oInvoice.tdsAmount, oInvoice.balancePayable, oInvoice.status
        ];
      });
      const sCsv = [aHeaders].concat(aRows).map((aRow) =>
        aRow.map((sValue) => '"' + String(sValue == null ? "" : sValue).replace(/"/g, '""') + '"').join(",")
      ).join("\r\n");
      const sUrl = URL.createObjectURL(new Blob([sCsv], { type: "text/csv;charset=utf-8" }));
      const oLink = document.createElement("a");
      oLink.href = sUrl;
      oLink.download = "customer-ledger.csv";
      oLink.click();
      URL.revokeObjectURL(sUrl);
    }
  });
});
