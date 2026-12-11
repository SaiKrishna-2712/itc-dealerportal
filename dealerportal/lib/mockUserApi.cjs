module.exports = async function () {
    return function (req, res) {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({
            "firstname": "Sai Krishna",
            "lastname": "Reddy",
            "email": "saikrishna.reddy@incture.com",
            "name": "saikrishna.reddy@incture.com",
            "scopes": [
                "openid"
            ],
            "displayName": "Sai Krishna Reddy (saikrishna.reddy@incture.com)"
        }));
    };
};