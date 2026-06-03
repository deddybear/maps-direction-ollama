function successResponse(res, data = null, message = "Success") {
    return res.json({
        success: true,
        message,
        data,
    });
}

function errorResponse(res, statusCode = 500, message = "Internal server error") {
    return res.status(statusCode).json({
        success: false,
        message,
    });
}

module.exports = {
    successResponse,
    errorResponse,
};