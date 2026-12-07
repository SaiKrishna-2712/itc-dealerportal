sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageToast"
], function (BaseController, JSONModel, DateFormat, MessageToast) {
    "use strict";

    var aRemarks = [
        "Customer reported receiving damaged items in the delivery.",
        "Customer received fewer items than the quantity ordered.",
        "Delivery arrived later than the confirmed delivery date.",
        "Customer received a different product than the one ordered.",
        "Items arrived with torn packaging and visible scratches.",
        "Customer was charged twice for the same order.",
        "Invoice total did not match the agreed purchase amount.",
        "Customer reported missing accessories in the package.",
        "Product stopped working shortly after the first use.",
        "Customer received the wrong size for the ordered item.",
        "Delivered product color did not match the order details.",
        "Customer reported a leak from the delivered container.",
        "Package was marked delivered but was not received.",
        "Customer has not received the refund for a returned item.",
        "Promotional discount was not applied to the final bill.",
        "Customer received an expired product in the shipment.",
        "Replacement item arrived with the same reported defect.",
        "Order was delivered to an incorrect shipping address.",
        "Customer reported poor product quality on inspection.",
        "Order was cancelled without notifying the customer."
    ];

    function createComplaintRows() {
        var aRows = [];
        var aStatuses = ["Resolved", "Pending", "In Progress"];
        var dComplaintDate = new Date(2026, 10, 12);
        for (var i = 0; i < 54; i += 1) {
            var sStatus = i === 0 || i >= 11 ? aStatuses[0] : (i < 7 ? aStatuses[1] : aStatuses[2]);
            aRows.push({
                complaintNumber: "34534535444",
                customer: "CH.Java & Company",
                complaintDate: new Date(dComplaintDate.getTime()),
                remarks: aRemarks[i % aRemarks.length],
                status: sStatus,
                statusState: sStatus === "Resolved" ? "Success" : (sStatus === "Pending" ? "Warning" : "Information")
            });
        }
        return aRows;
    }

    function normalizeDate(dDate) {
        if (!dDate) {
            return null;
        }
        return new Date(dDate.getFullYear(), dDate.getMonth(), dDate.getDate()).getTime();
    }

    return BaseController.extend("com.itc.dealerportal.controller.ComplaintStatus", {
        onInit: function () {
            this._aAllComplaints = createComplaintRows();
            this._oDateFormat = DateFormat.getDateInstance({ pattern: "dd/MM/yyyy" });
            this.getView().setModel(new JSONModel({
                customers: [
                    { key: "CH.Java & Company", text: "CH.Java & Company" },
                    { key: "43-ACME TRADERS", text: "43-ACME TRADERS" }
                ],
                filteredRows: this._aAllComplaints,
                itemsCountText: this.getText("complaintItemsCount", [this._aAllComplaints.length]),
                showingCountText: this.getText("complaintShowingCount", [this._aAllComplaints.length, this._aAllComplaints.length])
            }), "cs");
            this.getView().setModel(new JSONModel(this._defaultFilters()), "csFilter");
        },

        _defaultFilters: function () {
            return { customer: "CH.Java & Company", complaintNumber: "", dateFrom: null, dateTo: null };
        },

        formatComplaintDate: function (dDate) {
            return dDate ? this._oDateFormat.format(dDate) : "";
        },

        onSearch: function () {
            var oFilter = this.getView().getModel("csFilter").getData();
            if (!oFilter.customer) {
                MessageToast.show(this.getText("complaintSearchRequired"));
                return;
            }
            var sNumber = (oFilter.complaintNumber || "").trim().toLowerCase();
            var iFrom = normalizeDate(oFilter.dateFrom);
            var iTo = normalizeDate(oFilter.dateTo);
            var aFiltered = this._aAllComplaints.filter(function (oRow) {
                var iRowDate = normalizeDate(oRow.complaintDate);
                return oRow.customer === oFilter.customer
                    && (!sNumber || oRow.complaintNumber.toLowerCase().indexOf(sNumber) !== -1)
                    && (!iFrom || iRowDate >= iFrom)
                    && (!iTo || iRowDate <= iTo);
            });
            this._setFilteredRows(aFiltered);
        },

        _setFilteredRows: function (aRows) {
            var oModel = this.getView().getModel("cs");
            oModel.setProperty("/filteredRows", aRows);
            oModel.setProperty("/itemsCountText", this.getText("complaintItemsCount", [aRows.length]));
            oModel.setProperty("/showingCountText", this.getText("complaintShowingCount", [Math.min(aRows.length, 15), aRows.length]));
            var oTable = this.byId("complaintStatusTable");
            if (oTable) {
                oTable.getBinding("items").refresh(true);
            }
        },

        onUpdateFinished: function (oEvent) {
            var iVisible = oEvent.getParameter("actual") || 0;
            var iTotal = oEvent.getParameter("total") || 0;
            this.getView().getModel("cs").setProperty("/showingCountText", this.getText("complaintShowingCount", [iVisible, iTotal]));
        },

        onReset: function () {
            this.getView().getModel("csFilter").setData(this._defaultFilters());
            this._setFilteredRows(this._aAllComplaints.slice());
        },

        onExport: function () {
            var aRows = this.getView().getModel("cs").getProperty("/filteredRows") || [];
            var aCsv = [["Complaint Number", "Customer", "Complaint Date", "Remarks", "Status"]];
            aRows.forEach(function (oRow) {
                aCsv.push([
                    oRow.complaintNumber,
                    oRow.customer,
                    this.formatComplaintDate(oRow.complaintDate),
                    oRow.remarks,
                    oRow.status
                ]);
            }, this);
            var sCsv = aCsv.map(function (aCells) {
                return aCells.map(function (sValue) {
                    return '"' + String(sValue).replace(/"/g, '""') + '"';
                }).join(",");
            }).join("\r\n");
            var oUrl = URL.createObjectURL(new Blob([sCsv], { type: "text/csv;charset=utf-8" }));
            var oLink = document.createElement("a");
            oLink.href = oUrl;
            oLink.download = "complaint-status.csv";
            oLink.click();
            URL.revokeObjectURL(oUrl);
        }
    });
});
