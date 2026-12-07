sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], function (BaseController, JSONModel, Filter, FilterOperator, MessageToast) {
    "use strict";

    function createInvoices() {
        return [
            { invoiceNumber: "902042534", customer: "42-CH JAVA & COMPANY", date: "2026-07-08", quantity: "144.9", uom: "KG", receiptDate: "", receiptTime: "12:00:00 AM", damage: "0", remarks: "", selected: false },
            { invoiceNumber: "902042535", customer: "42-CH JAVA & COMPANY", date: "2026-07-14", quantity: "874.4", uom: "KG", receiptDate: "", receiptTime: "12:00:00 AM", damage: "0", remarks: "", selected: false },
            { invoiceNumber: "902042536", customer: "43-ACME TRADERS", date: "2026-07-14", quantity: "437.2", uom: "KG", receiptDate: "", receiptTime: "12:00:00 AM", damage: "0", remarks: "", selected: false }
        ];
    }

    return BaseController.extend("com.itc.dealerportal.controller.DeliveryConfirmation", {
        onInit: function () {
            this.getView().setModel(new JSONModel({
                customers: [
                    { key: "42-CH JAVA & COMPANY", text: "42-CH JAVA & COMPANY" },
                    { key: "43-ACME TRADERS", text: "43-ACME TRADERS" }
                ],
                invoices: createInvoices(),
                allSelected: false
            }), "dc");
            this.getView().setModel(new JSONModel(this._defaultFilters()), "dcFilter");
        },

        _defaultFilters: function () {
            return { customer: "", dateFrom: "", dateTo: "" };
        },

        _applyFilters: function () {
            var oFilters = this.getView().getModel("dcFilter").getData();
            var aFilters = [];
            if (oFilters.customer) {
                aFilters.push(new Filter("customer", FilterOperator.EQ, oFilters.customer));
            }
            if (oFilters.dateFrom) {
                aFilters.push(new Filter("date", FilterOperator.GE, oFilters.dateFrom));
            }
            if (oFilters.dateTo) {
                aFilters.push(new Filter("date", FilterOperator.LE, oFilters.dateTo));
            }
            this.byId("idDeliveryConfirmationTable").getBinding("items").filter(aFilters);
        },

        onSearch: function () {
            this._applyFilters();
        },

        onResetFilters: function () {
            this.getView().getModel("dcFilter").setData(this._defaultFilters());
            this._applyFilters();
        },

        onSelectAll: function (oEvent) {
            var bSelected = oEvent.getParameter("selected");
            var oModel = this.getView().getModel("dc");
            var aInvoices = oModel.getProperty("/invoices") || [];
            aInvoices.forEach(function (oInvoice) { oInvoice.selected = bSelected; });
            oModel.setProperty("/invoices", aInvoices);
            oModel.setProperty("/allSelected", bSelected && aInvoices.length > 0);
        },

        onSelectionChange: function () {
            var oModel = this.getView().getModel("dc");
            var aInvoices = oModel.getProperty("/invoices") || [];
            oModel.setProperty("/allSelected", aInvoices.length > 0 && aInvoices.every(function (oInvoice) { return oInvoice.selected; }));
        },

        onResetEntries: function () {
            var oModel = this.getView().getModel("dc");
            oModel.setProperty("/invoices", createInvoices());
            oModel.setProperty("/allSelected", false);
        },

        onSubmit: function () {
            var aSelected = (this.getView().getModel("dc").getProperty("/invoices") || []).filter(function (oInvoice) { return oInvoice.selected; });
            if (!aSelected.length) {
                MessageToast.show(this.getText("deliveryConfirmSelectInvoice"));
                return;
            }
            if (aSelected.some(function (oInvoice) { return !oInvoice.receiptDate; })) {
                MessageToast.show(this.getText("deliveryConfirmReceiptDateRequired"));
                return;
            }
            MessageToast.show(this.getText("deliveryConfirmSubmitted"));
        }
    });
});
