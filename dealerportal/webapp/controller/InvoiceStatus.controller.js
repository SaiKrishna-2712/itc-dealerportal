sap.ui.define([
  "com/itc/dealerportal/controller/BaseController",
  "sap/ui/model/json/JSONModel",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/ui/core/format/DateFormat",
  "sap/m/MessageToast"
], (BaseController, JSONModel, Filter, FilterOperator, DateFormat, MessageToast) => {
  "use strict";

  function toDate(value) {
    return value ? String(value).slice(0, 10) : "";
  }

  function mapInvoice(invoice) {
    const balanceAmount = Number(invoice.balanceAmount) || 0;
    const overdueDays = Number(invoice.overdue) || 0;
    const partialSettlement = invoice.partialSettlement === true || invoice.partialSettlement === "true" || invoice.partialSettlement === "Yes";
    return Object.assign({}, invoice, {
      invoiceNo: invoice.invoiceNo || invoice.ID || "",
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
      this.getView().setModel(new JSONModel({}), "invoice");
      this.getView().setModel(new JSONModel(this._getDefaultFilters()), "filter");

      this.getRouter()
        .getRoute("RouteInvoiceStatus")
        .attachPatternMatched(this._onRouteMatched, this);
    },

    _onRouteMatched() {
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
      const oRequest = new JSONModel();

      oView.setBusy(true);
      oRequest.loadData(
        "/pspd_routing/odata/v4/finance/getInvoiceStatuses",
        null,
        true,
        "GET",
        false,
        false,
        { Accept: "application/json" }
      ).then(() => {
        const data = oRequest.getData();
        const aInvoices = (Array.isArray(data) ? data : (data.value || [])).map(mapInvoice);
        const uniqueOptions = (sField) => Array.from(new Set(aInvoices.map((invoice) => invoice[sField]).filter(Boolean)))
          .map((value) => ({ key: value, name: value }));
        const oModel = oView.getModel("invoice");
        oModel.setData({
          invoices: aInvoices,
          filterOptions: {
            customers: uniqueOptions("customer"),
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
        this._applyFilters();
      })
        .catch((error) => {
          console.error("Failed to load customer ledger", error);
          MessageToast.show("Unable to load customer ledger");
        })
        .finally(() => oView.setBusy(false));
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
        ["customer", oData.customer],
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
        aFilters.push(new Filter("invoiceNo", FilterOperator.Contains, oData.search));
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
      this._applyFilters();
    },

    onResetFilter() {
      this.getView().getModel("filter").setData(this._getDefaultFilters());
      this._applyFilters();
    }
  });
});
