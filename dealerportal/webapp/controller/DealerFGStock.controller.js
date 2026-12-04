sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast"
], function (BaseController, JSONModel, MessageToast) {
    "use strict";

    function createStockRows() {
        return [
            { machineId: "TBNPM3", storageLoc: "TB04", storageLocDesc: "PAKD Godown 34", finishMill: "5000", custPo: "008830", custPoItem: "000010", custReqstdDate: "9/4/2012", orderNo: "10080865", item: "000010", matlCode: "RNFPC0036", matlDesc: "FLAT LAMINA", putup: "ROLL", pkgType: "STANDARD", gsm: "70", width: "700", length: "1000", rmWeight: "144.9", od: "900", rollsPack: "1", numberUnits: "1", nettWeight: "144.9", shippedQty: "0", balanceQty: "144.9", consigneeCo: "42", consigneeName: "CH JAVA & COMPANY", deliveryNameDestination: "CH JAVA & COMPANY", age: "12", reportGenerated: "03/12/2026", coreDia: "76", coreType: "Paper", ply: "1", grainDirection: "Machine", grossWeight: "145.5" },
            { machineId: "TBNPM3", storageLoc: "TB04", storageLocDesc: "PAKD Godown 34", finishMill: "5000", custPo: "009498", custPoItem: "000020", custReqstdDate: "1/10/2013", orderNo: "10093023", item: "000020", matlCode: "RNFPB0042", matlDesc: "FLAT LAMINA", putup: "ROLL", pkgType: "STANDARD", gsm: "80", width: "800", length: "1200", rmWeight: "874.4", od: "900", rollsPack: "1", numberUnits: "1", nettWeight: "874.4", shippedQty: "0", balanceQty: "874.4", consigneeCo: "42", consigneeName: "CH JAVA & COMPANY", deliveryNameDestination: "CH JAVA & COMPANY", age: "10", reportGenerated: "03/12/2026", coreDia: "76", coreType: "Paper", ply: "1", grainDirection: "Machine", grossWeight: "875.0" },
            { machineId: "TBNPM3", storageLoc: "TB04", storageLocDesc: "PAKD Godown 34", finishMill: "5000", custPo: "10743", custPoItem: "000010", custReqstdDate: "7/25/2013", orderNo: "10116090", item: "000010", matlCode: "RNFPC0036", matlDesc: "FLAT LAMINA", putup: "ROLL", pkgType: "STANDARD", gsm: "70", width: "700", length: "1000", rmWeight: "437.2", od: "900", rollsPack: "1", numberUnits: "1", nettWeight: "437.2", shippedQty: "0", balanceQty: "437.2", consigneeCo: "42", consigneeName: "CH JAVA & COMPANY", deliveryNameDestination: "CH JAVA & COMPANY", age: "9", reportGenerated: "03/12/2026", coreDia: "76", coreType: "Paper", ply: "1", grainDirection: "Machine", grossWeight: "437.8" },
            { machineId: "TBNPM3", storageLoc: "TB04", storageLocDesc: "PAKD Godown 34", finishMill: "5000", custPo: "10744", custPoItem: "000060", custReqstdDate: "7/25/2013", orderNo: "10116092", item: "000060", matlCode: "RNFWG0037", matlDesc: "FLOCKED PAPER", putup: "ROLL", pkgType: "STANDARD", gsm: "90", width: "900", length: "1200", rmWeight: "520.0", od: "900", rollsPack: "1", numberUnits: "1", nettWeight: "520.0", shippedQty: "0", balanceQty: "520.0", consigneeCo: "42", consigneeName: "CH JAVA & COMPANY", deliveryNameDestination: "CH JAVA & COMPANY", age: "8", reportGenerated: "03/12/2026", coreDia: "76", coreType: "Paper", ply: "1", grainDirection: "Machine", grossWeight: "520.6" },
            { machineId: "TBNPM3", storageLoc: "TB04", storageLocDesc: "PAKD Godown 34", finishMill: "5000", custPo: "20493", custPoItem: "000020", custReqstdDate: "12/12/2016", orderNo: "10255866", item: "000020", matlCode: "RNFWJ0037", matlDesc: "FLOCKED PAPER", putup: "ROLL", pkgType: "STANDARD", gsm: "90", width: "900", length: "1200", rmWeight: "610.0", od: "900", rollsPack: "1", numberUnits: "1", nettWeight: "610.0", shippedQty: "0", balanceQty: "610.0", consigneeCo: "42", consigneeName: "CH JAVA & COMPANY", deliveryNameDestination: "CH JAVA & COMPANY", age: "7", reportGenerated: "03/12/2026", coreDia: "76", coreType: "Paper", ply: "1", grainDirection: "Machine", grossWeight: "610.6" }
        ];
    }

    return BaseController.extend("com.itc.dealerportal.controller.DealerFGStock", {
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
                filtersVisible: true,
                filterToggleText: this.getText("hideFilters"),
                stocksAsOn: "-",
                showResults: false,
                stockRows: [],
                pagedRows: [],
                itemCount: "0 items",
                pageSize: "10",
                currentPage: 1,
                pageLabel: "1",
                pageCountLabel: "Page 1 of 1",
                allSelected: false,
                hasPreviousPage: false,
                hasNextPage: false
            }), "fg");
            this.getView().setModel(new JSONModel(this._defaultFilters()), "fgFilter");
        },

        _defaultFilters: function () {
            return { customer: "", dateFrom: null, dateTo: null, plant: "" };
        },

        onToggleFilters: function () {
            var oModel = this.getView().getModel("fg");
            var bVisible = !oModel.getProperty("/filtersVisible");
            oModel.setProperty("/filtersVisible", bVisible);
            oModel.setProperty("/filterToggleText", this.getText(bVisible ? "hideFilters" : "showFilters"));
        },

        onSearch: function () {
            var oFilters = this.getView().getModel("fgFilter").getData();
            if (!oFilters.customer || !oFilters.plant) {
                MessageToast.show(this.getText("dealerFGStockRequiredFields"));
                return;
            }
            var oModel = this.getView().getModel("fg");
            var aRows = createStockRows();
            oModel.setProperty("/stockRows", aRows);
            oModel.setProperty("/currentPage", 1);
            oModel.setProperty("/allSelected", false);
            this._refreshPagination();
            oModel.setProperty("/stocksAsOn", new Date().toLocaleDateString("en-GB"));
            oModel.setProperty("/showResults", true);
            MessageToast.show(this.getText("dealerFGStockSearchApplied"));
        },

        _refreshPagination: function () {
            var oModel = this.getView().getModel("fg");
            var aRows = oModel.getProperty("/stockRows") || [];
            var iPageSize = Number(oModel.getProperty("/pageSize")) || 10;
            var iPageCount = Math.max(1, Math.ceil(aRows.length / iPageSize));
            var iCurrentPage = Math.min(Math.max(1, Number(oModel.getProperty("/currentPage")) || 1), iPageCount);
            var iStart = (iCurrentPage - 1) * iPageSize;

            oModel.setProperty("/currentPage", iCurrentPage);
            oModel.setProperty("/pageLabel", String(iCurrentPage));
            oModel.setProperty("/pagedRows", aRows.slice(iStart, iStart + iPageSize));
            oModel.setProperty("/itemCount", aRows.length + " items");
            oModel.setProperty("/hasPreviousPage", iCurrentPage > 1);
            oModel.setProperty("/hasNextPage", iCurrentPage < iPageCount);
            oModel.setProperty("/pageCountLabel", "Page " + iCurrentPage + " of " + iPageCount);
        },

        onPageSizeChange: function (oEvent) {
            var oSelectedItem = oEvent.getParameter("selectedItem");
            if (!oSelectedItem) {
                return;
            }
            var oModel = this.getView().getModel("fg");
            oModel.setProperty("/pageSize", oSelectedItem.getKey());
            oModel.setProperty("/currentPage", 1);
            this._refreshPagination();
        },

        onSelectAll: function (oEvent) {
            var bSelected = oEvent.getParameter("selected");
            var oModel = this.getView().getModel("fg");
            var aRows = oModel.getProperty("/stockRows") || [];
            aRows.forEach(function (oRow) {
                oRow.selected = bSelected;
            });
            oModel.setProperty("/stockRows", aRows);
            oModel.setProperty("/allSelected", bSelected && aRows.length > 0);
            this._refreshPagination();
        },

        onStockRowSelectionChange: function (oEvent) {
            var oModel = this.getView().getModel("fg");
            var aRows = oModel.getProperty("/stockRows") || [];
            var oRow = oEvent.getSource().getBindingContext("fg").getObject();
            var iVisibleIndex = Number(oEvent.getSource().getBindingContext("fg").getPath().split("/").pop());
            var iPageOffset = (Number(oModel.getProperty("/currentPage")) - 1) * Number(oModel.getProperty("/pageSize"));
            var iAbsoluteIndex = iPageOffset + iVisibleIndex;
            if (aRows[iAbsoluteIndex]) {
                aRows[iAbsoluteIndex].selected = oEvent.getParameter("selected");
            } else if (oRow) {
                var iRowIndex = aRows.indexOf(oRow);
                if (iRowIndex !== -1) {
                    aRows[iRowIndex].selected = oEvent.getParameter("selected");
                }
            }
            oModel.setProperty("/stockRows", aRows);
            oModel.setProperty("/allSelected", aRows.length > 0 && aRows.every(function (oItem) { return oItem.selected; }));
            this._refreshPagination();
        },

        onPreviousPage: function () {
            var oModel = this.getView().getModel("fg");
            oModel.setProperty("/currentPage", Number(oModel.getProperty("/currentPage")) - 1);
            this._refreshPagination();
        },

        onNextPage: function () {
            var oModel = this.getView().getModel("fg");
            oModel.setProperty("/currentPage", Number(oModel.getProperty("/currentPage")) + 1);
            this._refreshPagination();
        },

        onReset: function () {
            this.getView().getModel("fgFilter").setData(this._defaultFilters());
            var oModel = this.getView().getModel("fg");
            oModel.setProperty("/stocksAsOn", "-");
            oModel.setProperty("/stockRows", []);
            oModel.setProperty("/pagedRows", []);
            oModel.setProperty("/itemCount", "0 items");
            oModel.setProperty("/showResults", false);
            oModel.setProperty("/pageSize", "10");
            oModel.setProperty("/currentPage", 1);
            oModel.setProperty("/pageLabel", "1");
            oModel.setProperty("/pageCountLabel", "Page 1 of 1");
            oModel.setProperty("/allSelected", false);
            oModel.setProperty("/hasPreviousPage", false);
            oModel.setProperty("/hasNextPage", false);
        },

        onExport: function () {
            MessageToast.show(this.getText("dispatchExportRequested"));
        },

        onManageEmailScheduler: function () {
            MessageToast.show(this.getText("dealerFGStockSchedulerUnavailable"));
        }
    });
});
