sap.ui.define([
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator"
], (Filter, FilterOperator) => {
  "use strict";

  function getCustomerId(oComponent) {
    const oModel = oComponent.getModel("customerV4OdataModel");
    if (!oModel) {
      return Promise.reject(new Error("Customer ID OData V4 model is unavailable"));
    }

    const oOperation = oModel.bindContext("/getLoggedInUserCustomerId(...)");
    return oOperation.execute().then(() => oOperation.getBoundContext().requestObject()).then((oResult) => {
      const oData = oResult && (oResult.value || oResult.d || oResult);
      const oNested = oData && (oData.getLoggedInUserCustomerId || oData.LoggedInUserCustomer);
      const sCustomerId = String(
        (oData && (oData.customerId || oData.Customer_ID))
        || (oNested && (oNested.customerId || oNested.Customer_ID))
        || ""
      ).trim();
      if (!sCustomerId) {
        throw new Error("The logged-in customer ID was not returned by OData V4");
      }
      return sCustomerId;
    });
  }

  function load(oComponent) {
    const oModel = oComponent.getModel("customerOdataModel");
    if (!oModel) {
      return Promise.reject(new Error("Customer OData V2 model is unavailable"));
    }

    return getCustomerId(oComponent).then((sCustomerId) => new Promise((resolve, reject) => {
      oModel.read("/Customers", {
        filters: [new Filter("Customer_ID", FilterOperator.EQ, sCustomerId)],
        urlParameters: { "$select": "Customer_ID,Customer_Name,Customer_email" },
        success: (oResult) => {
          const aRows = oResult.results || (oResult.d && oResult.d.results) || [];
          const aCustomers = aRows.map((oCustomer) => ({
            key: String(oCustomer.Customer_ID || "").trim(),
            name: String(oCustomer.Customer_Name || "").trim(),
            email: String(oCustomer.Customer_email || "").trim()
          })).filter((oCustomer) => oCustomer.key && oCustomer.name && oCustomer.key === sCustomerId);
          resolve({ customerId: sCustomerId, customers: aCustomers });
        },
        error: reject
      });
    }));
  }

  function loadV2(oComponent) {
    const oModel = oComponent.getModel("customerOdataModel");
    if (!oModel) {
      return Promise.reject(new Error("Customer OData V2 model is unavailable"));
    }

    return new Promise((resolve, reject) => {
      oModel.callFunction("/getLoggedInUserCustomerId", {
        method: "GET",
        success: (oResult) => {
          const oData = oResult && (oResult.d || oResult);
          const oNested = oData && (oData.getLoggedInUserCustomerId || oData.LoggedInUserCustomer);
          const sCustomerId = String(
            (oData && (oData.customerId || oData.Customer_ID))
            || (oNested && (oNested.customerId || oNested.Customer_ID))
            || ""
          ).trim();
          if (!sCustomerId) {
            reject(new Error("The logged-in customer ID was not returned by OData V2"));
            return;
          }

          oModel.read("/Customers", {
            filters: [new Filter("Customer_ID", FilterOperator.EQ, sCustomerId)],
            urlParameters: { "$select": "Customer_ID,Customer_Name,Customer_email" },
            success: (oCustomersResult) => {
              const aRows = oCustomersResult.results || (oCustomersResult.d && oCustomersResult.d.results) || [];
              const aCustomers = aRows.map((oCustomer) => ({
                key: String(oCustomer.Customer_ID || "").trim(),
                name: String(oCustomer.Customer_Name || "").trim(),
                email: String(oCustomer.Customer_email || "").trim()
              })).filter((oCustomer) => oCustomer.key && oCustomer.name);
              resolve({ customerId: sCustomerId, customers: aCustomers });
            },
            error: reject
          });
        },
        error: reject
      });
    });
  }

  return { getCustomerId, load, loadV2 };
});
