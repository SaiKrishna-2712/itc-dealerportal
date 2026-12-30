sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/BusyIndicator",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (BaseController, JSONModel, BusyIndicator, MessageBox, MessageToast) {
    "use strict";

    // Routes
    const CREATE_ROUTE = "RouteCreatePlanning";
    const EDIT_ROUTE = "RouteUpdatePlanning";
    const LIST_ROUTE = "RoutePlanning";

    // OData V2 model
    const MODEL = "planningOdataModel";

    // Form fields. Names match the request body
    const TEXT_FIELDS = [
        "PaperMachine", "RunningQuality", "RunUpToDate", "ChangeoverQuality",
        "RunDateFrom", "RunDateTo", "FollowedByQuality", "Location"
    ];
    const IMAGE_FIELDS = ["ImageContent", "ImageFileName", "ImageMimeType"];
    const ALL_FIELDS = [...TEXT_FIELDS, ...IMAGE_FIELDS];
    const DATE_FIELDS = ["RunUpToDate", "RunDateFrom", "RunDateTo"];

    /**
     * One page for both Create and Update Planning.
     * this._sId       record ID on the update route, undefined on create
     * this._oOriginal saved values of the record being updated
     */
    return BaseController.extend("com.itc.dealerportal.controller.CreatePlanning", {

        /* ===== Lifecycle and routing ===== */

        onInit: function () {
            this.getView().setModel(new JSONModel(), "create");
            this.getRouter().getRoute(CREATE_ROUTE).attachPatternMatched(this._onRouteMatched, this);
            this.getRouter().getRoute(EDIT_ROUTE).attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {
            this._sId = oEvent.getParameter("arguments").id;
            this._oOriginal = {};
            this._resetForm();

            if (this._sId) {
                this._loadRecord(this._sId);
            }
        },

        /* ===== User actions ===== */

        onToggleFields: function () {
            const oModel = this._getViewModel();
            oModel.setProperty("/showFields", !oModel.getProperty("/showFields"));
        },

        onReset: function () {
            this._resetForm();
        },

        onCancel: function () {
            this.getRouter().navTo(LIST_ROUTE);
        },

        onSubmit: async function () {
            if (!this._validate()) {
                MessageToast.show(this.getText("fixErrors"));
                return;
            }

            const bEdit = !!this._sId;
            const oData = this._getViewModel().getProperty("/data");
            const oPayload = bEdit ? this._getChanges(oData) : oData;

            // On update, a payload with only the ID means nothing changed
            if (bEdit && Object.keys(oPayload).length === 1) {
                MessageToast.show(this.getText("noChanges"));
                return;
            }

            BusyIndicator.show(0);
            try {
                await this._post(bEdit ? "/updatePlanning" : "/createPlanning", oPayload);
                MessageToast.show(this.getText(bEdit ? "planningUpdated" : "planningCreated"));
                this.getRouter().navTo(LIST_ROUTE);
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, bEdit ? "planningUpdateError" : "planningCreateError"));
            } finally {
                BusyIndicator.hide();
            }
        },

        /* ===== Form data ===== */

        // Create: empty form. Update: back to the saved values
        _resetForm: function () {
            const oData = {};
            ALL_FIELDS.forEach((sField) => { oData[sField] = this._oOriginal[sField] || ""; });

            this._getViewModel().setData({
                id: this._sId || "",
                data: oData,
                errors: {},
                preview: "",
                isEdit: !!this._sId,
                showFields: true
            });
            this.byId("imageUploader").clear();
        },

        _loadRecord: async function (sId) {
            BusyIndicator.show(0);
            try {
                const oModel = this.getModel(MODEL);
                await oModel.metadataLoaded(true);
                const oRecord = await this._read(oModel.createKey("/Planning", { ID: sId }));

                // The user may have opened another record while this one was loading
                if (sId !== this._sId) {
                    return;
                }

                TEXT_FIELDS.forEach((sField) => {
                    this._oOriginal[sField] = this._toFormValue(oRecord[sField]);
                });
                this._resetForm();
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, "planningLoadError"));
                this.getRouter().navTo(LIST_ROUTE);
            } finally {
                BusyIndicator.hide();
            }
        },

        // V2 returns dates as Date objects, the form and the action need yyyy-MM-dd
        _toFormValue: function (vValue) {
            return vValue instanceof Date ? vValue.toISOString().slice(0, 10) : (vValue || "");
        },

        // ID plus only what the user changed. Image fields go only if a new image was chosen
        _getChanges: function (oData) {
            const oChanges = { ID: this._sId };

            TEXT_FIELDS.forEach((sField) => {
                if (oData[sField] !== this._oOriginal[sField]) {
                    oChanges[sField] = oData[sField];
                }
            });

            if (oData.ImageContent) {
                IMAGE_FIELDS.forEach((sField) => { oChanges[sField] = oData[sField]; });
            }
            return oChanges;
        },

        /* ===== Validation ===== */

        // Create: every field is required. Update: only fields that already had a value
        _validate: function () {
            const oModel = this._getViewModel();
            const oData = oModel.getProperty("/data");
            const oErrors = {};

            ALL_FIELDS.forEach((sField) => {
                const bRequired = !this._sId || !!this._oOriginal[sField];
                const bEmpty = !String(oData[sField] || "").trim();

                if (bEmpty) {
                    if (bRequired) {
                        oErrors[sField] = this.getText("fieldRequired");
                    }
                } else if (DATE_FIELDS.includes(sField) && !/^\d{4}-\d{2}-\d{2}$/.test(oData[sField])) {
                    oErrors[sField] = this.getText("invalidDate");
                }
            });

            // ISO dates compare correctly as strings
            const bDatesValid = !oErrors.RunDateFrom && !oErrors.RunDateTo;
            if (bDatesValid && oData.RunDateFrom && oData.RunDateTo && oData.RunDateTo < oData.RunDateFrom) {
                oErrors.RunDateTo = this.getText("dateRangeError");
            }

            oModel.setProperty("/errors", oErrors);
            return Object.keys(oErrors).length === 0;
        },

        /* ===== Image upload ===== */

        onImageChange: function (oEvent) {
            const oFile = oEvent.getParameter("files")?.[0];
            this._clearImage();
            if (!oFile) {
                return;
            }

            const oModel = this._getViewModel();
            const oReader = new FileReader();

            oReader.onload = () => {
                const sDataUrl = oReader.result;
                oModel.setProperty("/preview", sDataUrl);
                // Backend expects base64 without the "data:...;base64," prefix
                oModel.setProperty("/data/ImageContent", sDataUrl.split(",")[1]);
                oModel.setProperty("/data/ImageFileName", oFile.name);
                oModel.setProperty("/data/ImageMimeType", oFile.type);
                oModel.setProperty("/errors/ImageContent", "");
            };
            oReader.onerror = () => MessageBox.error(this.getText("imageReadError"));
            oReader.readAsDataURL(oFile);
        },

        onImageTypeError: function () {
            this._rejectImage("imageTypeError");
        },

        onImageSizeError: function () {
            this._rejectImage("imageSizeError");
        },

        _rejectImage: function (sTextKey) {
            this._clearImage();
            this.byId("imageUploader").clear();
            this._getViewModel().setProperty("/errors/ImageContent", this.getText(sTextKey));
        },

        _clearImage: function () {
            const oModel = this._getViewModel();
            IMAGE_FIELDS.forEach((sField) => { oModel.setProperty("/data/" + sField, ""); });
            oModel.setProperty("/preview", "");
        },

        /* ===== Backend calls ===== */

        _read: function (sPath) {
            return new Promise((resolve, reject) => {
                this.getModel(MODEL).read(sPath, {
                    headers: this._getHeaders(),
                    success: resolve,
                    error: reject
                });
            });
        },

        // Actions need POST, which the V2 model sends through create()
        _post: function (sPath, oPayload) {
            return new Promise((resolve, reject) => {
                this.getModel(MODEL).create(sPath, oPayload, {
                    headers: this._getHeaders(),
                    success: resolve,
                    error: reject
                });
            });
        },

        /* ===== Helpers ===== */

        _getViewModel: function () {
            return this.getView().getModel("create");
        },

        _getHeaders: function () {
            return { "x-erp": this.getModel("authorizationModel").getProperty("/selectedErp") };
        },

        _getErrorMessage: function (oError, sFallbackKey) {
            let oBody;
            try {
                oBody = JSON.parse(oError.responseText).error;
            } catch (e) {
                // Response is not JSON, so fall back to the status code
            }

            if (oBody?.code === "DMS_UPLOAD_FAILED") {
                return this.getText("imageUploadError");
            }

            const mStatusKeys = { "403": "planningForbidden", "404": "planningNotFound" };
            return oBody?.message?.value
                || this.getText(mStatusKeys[String(oError.statusCode)] || sFallbackKey);
        }
    });
});