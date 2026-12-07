sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], function (BaseController, JSONModel, Filter, FilterOperator, MessageToast) {
    "use strict";

    function createDispatchRows(oFilters) {
        var sInvoiceDate = oFilters.invoiceFrom || new Date().toISOString().slice(0, 10);
        var aRows = [
            { customer: "42-CH JAVA & COMPANY", plant: "2000", machineId: "TBNPM3", storageLoc: "TB04", storageLocDesc: "PAKD Godown 34", finishMill: "5000", custPo: "008830", custPoItem: "000010", custReqstdDate: "9/4/2012", orderNo: "10080865", item: "000010", matlCode: "RNFPC0036", matlDesc: "FLAT LAMINA", putup: "ROLL", pkgType: "STANDARD", gsm: "70", width: "700", length: "1000", rmWeight: "144.9", od: "900", rollsPack: "1", numberUnits: "1", nettWeight: "144.9", shippedQty: "0", balanceQty: "144.9", consigneeCo: "42", consigneeName: "CH JAVA & COMPANY", deliveryNameDestination: "CH JAVA & COMPANY", age: "12", reportGenerated: "03/12/2026", coreDia: "76", coreType: "Paper", ply: "1", grainDirection: "Machine", grossWeight: "145.5" },
            { customer: "42-CH JAVA & COMPANY", plant: "2000", machineId: "TBNPM3", storageLoc: "TB04", storageLocDesc: "PAKD Godown 34", finishMill: "5000", custPo: "009498", custPoItem: "000020", custReqstdDate: "1/10/2013", orderNo: "10093023", item: "000020", matlCode: "RNFPB0042", matlDesc: "FLAT LAMINA", putup: "ROLL", pkgType: "STANDARD", gsm: "80", width: "800", length: "1200", rmWeight: "874.4", od: "900", rollsPack: "1", numberUnits: "1", nettWeight: "874.4", shippedQty: "0", balanceQty: "874.4", consigneeCo: "42", consigneeName: "CH JAVA & COMPANY", deliveryNameDestination: "CH JAVA & COMPANY", age: "10", reportGenerated: "03/12/2026", coreDia: "76", coreType: "Paper", ply: "1", grainDirection: "Machine", grossWeight: "875.0" },
            { customer: "42-CH JAVA & COMPANY", plant: "2000", machineId: "TBNPM3", storageLoc: "TB04", storageLocDesc: "PAKD Godown 34", finishMill: "5000", custPo: "10743", custPoItem: "000010", custReqstdDate: "7/25/2013", orderNo: "10116090", item: "000010", matlCode: "RNFPC0036", matlDesc: "FLAT LAMINA", putup: "ROLL", pkgType: "STANDARD", gsm: "70", width: "700", length: "1000", rmWeight: "437.2", od: "900", rollsPack: "1", numberUnits: "1", nettWeight: "437.2", shippedQty: "0", balanceQty: "437.2", consigneeCo: "42", consigneeName: "CH JAVA & COMPANY", deliveryNameDestination: "CH JAVA & COMPANY", age: "9", reportGenerated: "03/12/2026", coreDia: "76", coreType: "Paper", ply: "1", grainDirection: "Machine", grossWeight: "437.8" },
            { customer: "43-ACME TRADERS", plant: "2100", machineId: "TBNPM3", storageLoc: "TB04", storageLocDesc: "PAKD Godown 34", finishMill: "5000", custPo: "10744", custPoItem: "000060", custReqstdDate: "7/25/2013", orderNo: "10116092", item: "000060", matlCode: "RNFWG0037", matlDesc: "FLOCKED PAPER", putup: "ROLL", pkgType: "STANDARD", gsm: "90", width: "900", length: "1200", rmWeight: "520.0", od: "900", rollsPack: "1", numberUnits: "1", nettWeight: "520.0", shippedQty: "0", balanceQty: "520.0", consigneeCo: "43", consigneeName: "ACME TRADERS", deliveryNameDestination: "ACME TRADERS", age: "8", reportGenerated: "03/12/2026", coreDia: "76", coreType: "Paper", ply: "1", grainDirection: "Machine", grossWeight: "520.6" },
            { customer: "43-ACME TRADERS", plant: "2100", machineId: "TBNPM3", storageLoc: "TB04", storageLocDesc: "PAKD Godown 34", finishMill: "5000", custPo: "20493", custPoItem: "000020", custReqstdDate: "12/12/2016", orderNo: "10255866", item: "000020", matlCode: "RNFWJ0037", matlDesc: "FLOCKED PAPER", putup: "ROLL", pkgType: "STANDARD", gsm: "90", width: "900", length: "1200", rmWeight: "610.0", od: "900", rollsPack: "1", numberUnits: "1", nettWeight: "610.0", shippedQty: "0", balanceQty: "610.0", consigneeCo: "43", consigneeName: "ACME TRADERS", deliveryNameDestination: "ACME TRADERS", age: "7", reportGenerated: "03/12/2026", coreDia: "76", coreType: "Paper", ply: "1", grainDirection: "Machine", grossWeight: "610.6" }
        ];
        return aRows.map(function (oRow) {
            oRow.invoiceDate = sInvoiceDate;
            return oRow;
        });
    }

    return BaseController.extend("com.itc.dealerportal.controller.Dispatch", {
        onInit: function () {
            this.getView().setModel(new JSONModel({
                customers: [
                    { key: "42-CH JAVA & COMPANY", text: "42-CH JAVA & COMPANY" },
                    { key: "43-ACME TRADERS", text: "43-ACME TRADERS" }
                ],
                plants: [
                    { key: "2000", text: "2000" },
                    { key: "2100", text: "2100" }
                ],
                invoices: [],
                showResults: false
            }), "dispatch");
            this.getView().setModel(new JSONModel(this._defaultFilters()), "dispatchFilter");
        },

        _defaultFilters: function () {
            return { customer: "", invoiceFrom: "", invoiceTo: "", plant: "", search: "" };
        },

        _applyFilters: function () {
            var oFilterData = this.getView().getModel("dispatchFilter").getData();
            var aFilters = [];
            if (oFilterData.customer) {
                aFilters.push(new Filter("customer", FilterOperator.EQ, oFilterData.customer));
            }
            if (oFilterData.plant) {
                aFilters.push(new Filter("plant", FilterOperator.EQ, oFilterData.plant));
            }
            if (oFilterData.invoiceFrom) {
                aFilters.push(new Filter("invoiceDate", FilterOperator.GE, oFilterData.invoiceFrom));
            }
            if (oFilterData.invoiceTo) {
                aFilters.push(new Filter("invoiceDate", FilterOperator.LE, oFilterData.invoiceTo));
            }
            if (oFilterData.search) {
                var aSearchFields = ["machineId", "storageLoc", "storageLocDesc", "finishMill", "custPo", "custPoItem", "orderNo", "item", "matlCode", "matlDesc", "putup", "pkgType", "consigneeName", "deliveryNameDestination"];
                aFilters.push(new Filter({
                    filters: aSearchFields.map(function (sField) {
                        return new Filter(sField, FilterOperator.Contains, oFilterData.search);
                    }),
                    and: false
                }));
            }
            this.byId("idDispatchTable").getBinding("items").filter(aFilters);
        },

        onApplyFilter: function () {
            var oModel = this.getView().getModel("dispatch");
            var oFilterData = this.getView().getModel("dispatchFilter").getData();
            oModel.setProperty("/invoices", createDispatchRows(oFilterData));
            oModel.setProperty("/showResults", true);
            this._applyFilters();
        },

        onResetFilter: function () {
            this.getView().getModel("dispatchFilter").setData(this._defaultFilters());
            var oModel = this.getView().getModel("dispatch");
            oModel.setProperty("/invoices", []);
            oModel.setProperty("/showResults", false);
            this._applyFilters();
        },

        onSearch: function (oEvent) {
            this.getView().getModel("dispatchFilter").setProperty("/search", oEvent.getParameter("newValue"));
            this._applyFilters();
        },

        onExport: function () {
            MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("dispatchExportRequested"));
        }
    });
});
