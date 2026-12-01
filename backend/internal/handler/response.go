package handler

import "github.com/gin-gonic/gin"

type JSONResponse struct {
	Success bool   `json:"success"`
	Message string `json:"message"`
	Data    any    `json:"data,omitempty"`
}

func RespondSuccess(c *gin.Context, statusCode int, message string, data any) {
	c.JSON(statusCode, JSONResponse{
		Success: true,
		Message: message,
		Data:    data,
	})
}

func RespondError(c *gin.Context, statusCode int, message string) {
	c.JSON(statusCode, JSONResponse{
		Success: false,
		Message: message,
	})
}
