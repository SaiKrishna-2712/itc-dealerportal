sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/format/DateFormat",
    "sap/ui/table/Column",
    "sap/m/Label",
    "sap/m/Text",
    "sap/m/Button",
    "sap/m/Link",
    "sap/m/MessageBox"
], function (BaseController, JSONModel, DateFormat,
    Column, Label, Text, Button, Link, MessageBox) {
    "use strict";

    // The only service names the page needs
    const MODEL = "planningOdataModel";
    const ENTITY_SET = "Planning";
    const ROUTE = "RoutePlanning";

    /**
     * Planning list with a details dialog.
     * Columns are built from the service metadata.
     */
    return BaseController.extend("com.itc.dealerportal.controller.Planning", {

        /* ===== Lifecycle ===== */

        onInit: function () {
            this._properties = [];      // entity properties from metadata, key first
            this._imageRequest = 0;     // number of the latest image request

            this._model = new JSONModel({ rows: [], count: 0, details: [], image: {} });
            this._model.setSizeLimit(Number.MAX_SAFE_INTEGER);
            this.getView().setModel(this._model, "view");

            this.getRouter().getRoute(ROUTE).attachPatternMatched(this._loadData, this);
        },

        /* ===== User actions ===== */

        onCreate: function () {
            this.getRouter().navTo("RouteCreatePlanning");
        },

        onEdit: function (oEvent) {
            const oRecord = this._getRowObject(oEvent);
            this.getRouter().navTo("RouteUpdatePlanning", { id: oRecord.ID });
        },

        // ID link: reads Planning(guid'...') and shows it in a dialog
        onShowDetails: async function (oEvent) {
            const oRecord = this._getRowObject(oEvent);
            const sPath = this.getModel(MODEL).createKey("/" + ENTITY_SET, oRecord);
            const oTable = this.byId("table");
            oTable.setBusy(true);

            try {
                const oRow = this._toRow(await this._read(sPath));
                this._model.setProperty("/details", this._toDetails(oRow));

                this._loadImage(oRecord.ID); // not awaited, so the dialog opens immediately
                await this._openDetailsDialog();
            } catch (oError) {
                MessageBox.error(this.getText("planningLoadError"));
            } finally {
                oTable.setBusy(false);
            }
        },

        onCloseDetails: function () {
            this.byId("planningDetailsDialog").close();
        },

        /* ===== List ===== */

        _loadData: async function () {
            const oTable = this.byId("table");
            oTable.setBusy(true);

            try {
                await this._createColumns();
                const oData = await this._read("/" + ENTITY_SET);
                this._model.setProperty("/rows", oData.results.map((oResult) => this._toRow(oResult)));
                this._model.setProperty("/count", oData.results.length);
            } catch (oError) {
                MessageBox.error(this.getText("planningLoadError"));
            } finally {
                oTable.setBusy(false);
            }
        },

        // Runs on every visit, but adds the columns only once
        _createColumns: async function () {
            const oModel = this.getModel(MODEL);
            await oModel.metadataLoaded(true);
            await oModel.getMetaModel().loaded();

            const oTable = this.byId("table");
            if (oTable.getColumns().length) {
                return;
            }

            const oMetaModel = oModel.getMetaModel();
            const oEntitySet = oMetaModel.getODataEntitySet(ENTITY_SET);
            const oEntityType = oMetaModel.getODataEntityType(oEntitySet.entityType);
            const aKeys = oEntityType.key.propertyRef.map((oKey) => oKey.name);
            const isKey = (oProperty) => aKeys.includes(oProperty.name);

            // Key first, so the ID link is the first column
            this._properties = [...oEntityType.property].sort((a, b) => isKey(b) - isKey(a));

            this._properties.forEach((oProperty) => {
                oTable.addColumn(this._createDataColumn(oProperty, isKey(oProperty)));
            });
            oTable.addColumn(this._createActionColumn());
        },

        // The key column is a link and wider (to fit the GUID). Fixed widths allow horizontal scroll
        _createDataColumn: function (oProperty, bIsKey) {
            const sText = "{view>" + oProperty.name + "}";

            return new Column({
                width: bIsKey ? "21rem" : "12.5rem",
                label: new Label({ text: this._getLabel(oProperty) }),
                template: bIsKey
                    ? new Link({ text: sText, press: this.onShowDetails.bind(this) })
                    : new Text({ text: sText, wrapping: false })
            });
        },

        _createActionColumn: function () {
            return new Column({
                width: "6rem",
                hAlign: "Center",
                label: new Label({ text: this.getText("action") }),
                template: new Button({
                    icon: "sap-icon://edit",
                    type: "Transparent",
                    tooltip: this.getText("edit"),
                    press: this.onEdit.bind(this)
                })
            });
        },

        /* ===== Details dialog ===== */

        _toDetails: function (oRow) {
            return this._properties.map((oProperty) => ({
                label: this._getLabel(oProperty),
                value: String(oRow[oProperty.name] ?? "")
            }));
        },

        // The fragment is loaded once and reused
        _openDetailsDialog: async function () {
            this._pDialog = this._pDialog || this.loadFragment({
                name: "com.itc.dealerportal.view.fragments.PlanningDetails"
            });
            (await this._pDialog).open();
        },

        _loadImage: function (sId) {
            // Ignores a late response for a previously opened record
            const iRequest = ++this._imageRequest;
            const setImage = (oImage) => {
                if (iRequest === this._imageRequest) {
                    this._model.setProperty("/image", oImage);
                }
            };

            setImage({ busy: true });

            this.getModel(MODEL).read("/getPlanningImage", {
                urlParameters: { ID: "guid'" + sId + "'" },
                headers: this._getHeaders(),
                success: (oData) => {
                    const sImage = (oData.getPlanningImage || oData).Image;

                    setImage(sImage
                        ? { src: "data:" + this._getMimeType(sImage) + ";base64," + sImage }
                        : { message: this.getText("planningNoImage") });
                },
                error: (oError) => {
                    const sKey = String(oError.statusCode) === "404" ? "planningNoImage" : "planningImageError";
                    setImage({ message: this.getText(sKey) });
                }
            });
        },

        // The API sends no MIME type, so read it from the Base64 signature
        _getMimeType: function (sImage) {
            if (sImage.startsWith("iVBOR")) { return "image/png"; }
            if (sImage.startsWith("R0lGOD")) { return "image/gif"; }
            if (sImage.startsWith("UklGR")) { return "image/webp"; }
            return "image/jpeg";
        },

        /* ===== Backend calls ===== */

        // useBatch is true on the model, so read() is sent as an OData $batch
        _read: function (sPath) {
            return new Promise((resolve, reject) => {
                this.getModel(MODEL).read(sPath, {
                    headers: this._getHeaders(),
                    success: resolve,
                    error: reject
                });
            });
        },

        /* ===== Helpers ===== */

        _getHeaders: function () {
            return { "x-erp": this.getModel("authorizationModel").getProperty("/selectedErp") };
        },

        _getRowObject: function (oEvent) {
            return oEvent.getSource().getBindingContext("view").getObject();
        },

        // Backend label if there is one, otherwise "RunDateFrom" -> "Run Date From"
        _getLabel: function (oProperty) {
            return oProperty["sap:label"] || oProperty.name
                .replace(/([a-z])([A-Z])/g, "$1 $2")
                .replace(/^./, (sChar) => sChar.toUpperCase());
        },

        // Formats dates by their metadata type
        _toRow: function (oResult) {
            const oFormats = {
                "Edm.DateTime": DateFormat.getDateInstance({ style: "medium", UTC: true }),
                "Edm.DateTimeOffset": DateFormat.getDateTimeInstance({ style: "medium" })
            };
            const oRow = { ...oResult };

            this._properties.forEach(({ name, type }) => {
                if (oRow[name] && oFormats[type]) {
                    oRow[name] = oFormats[type].format(oRow[name]);
                }
            });
            return oRow;
        }
    });
});