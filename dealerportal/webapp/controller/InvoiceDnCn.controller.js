sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast"
], function (BaseController, JSONModel, MessageToast) {
    "use strict";

    function escapePdfText(sText) {
        return String(sText || "")
            .replace(/[^\x20-\x7E]/g, "?")
            .replace(/\\/g, "\\\\")
            .replace(/\(/g, "\\(")
            .replace(/\)/g, "\\)");
    }

    function createPreviewPdf(oDocument) {
        var aLines = [
            "ITC Limited",
            oDocument.type,
            "Document Preview",
            "",
            "Customer: " + oDocument.customer,
            "Billing Document Number: " + oDocument.number,
            "Generated: " + oDocument.generated,
            "",
            "Document information",
            "This is a preview of the selected billing document.",
            "Document details will appear here when the billing service is connected."
        ];
        var aCommands = [
            "0.6 w",
            "50 700 m 545 700 l S",
            "50 600 m 545 600 l S",
            "BT",
            "/F1 22 Tf",
            "50 770 Td",
            "(" + escapePdfText(aLines[0]) + ") Tj",
            "/F1 15 Tf",
            "0 -34 Td",
            "(" + escapePdfText(aLines[1]) + ") Tj",
            "/F1 11 Tf",
            "0 -24 Td",
            "(" + escapePdfText(aLines[2]) + ") Tj"
        ];
        aLines.slice(3).forEach(function (sLine) {
            aCommands.push("0 -22 Td");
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

    return BaseController.extend("com.itc.dealerportal.controller.InvoiceDnCn", {
        onInit: function () {
            this.getView().setModel(new JSONModel({
                customers: [
                    { key: "42-CH JAVA & COMPANY", text: "42-CH JAVA & COMPANY" },
                    { key: "43-ACME TRADERS", text: "43-ACME TRADERS" }
                ],
                filtersVisible: true,
                filterToggleText: this.getText("hideFilters"),
                previewTitle: "",
                previewSource: ""
            }), "idc");
            this.getView().setModel(new JSONModel(this._defaultFilters()), "idcFilter");
        },

        _defaultFilters: function () {
            return {
                customer: "42-CH JAVA & COMPANY",
                documentTypeIndex: 1,
                billingDocumentNumber: ""
            };
        },

        onToggleFilters: function () {
            var oModel = this.getView().getModel("idc");
            var bVisible = !oModel.getProperty("/filtersVisible");
            oModel.setProperty("/filtersVisible", bVisible);
            oModel.setProperty("/filterToggleText", this.getText(bVisible ? "hideFilters" : "showFilters"));
        },

        onReset: function () {
            this.getView().getModel("idcFilter").setData(this._defaultFilters());
        },

        onSubmit: function () {
            var oFilters = this.getView().getModel("idcFilter").getData();
            if (!oFilters.customer || !oFilters.billingDocumentNumber.trim()) {
                MessageToast.show(this.getText("invoiceDnCnRequiredFields"));
                return;
            }
            var sDocumentType = Number(oFilters.documentTypeIndex) === 0 ? this.getText("invoiceDnTypeInvoice") : this.getText("invoiceDnPreviewCreditNote");
            var sPreviewPdf = createPreviewPdf({
                type: sDocumentType,
                customer: oFilters.customer,
                number: oFilters.billingDocumentNumber.trim(),
                generated: new Date().toLocaleDateString("en-GB")
            });
            if (this._sPreviewUrl) {
                URL.revokeObjectURL(this._sPreviewUrl);
            }
            this._sPreviewUrl = URL.createObjectURL(new Blob([sPreviewPdf], { type: "application/pdf" }));
            this.getView().getModel("idc").setProperty("/previewTitle", sDocumentType + " - " + oFilters.billingDocumentNumber.trim());
            this.getView().getModel("idc").setProperty("/previewSource", this._sPreviewUrl);
            this.byId("invoiceDnCnPreviewDialog").open();
        },

        onClosePreview: function () {
            this.byId("invoiceDnCnPreviewDialog").close();
        },

        onExit: function () {
            if (this._sPreviewUrl) {
                URL.revokeObjectURL(this._sPreviewUrl);
                this._sPreviewUrl = null;
            }
        }
    });
});
