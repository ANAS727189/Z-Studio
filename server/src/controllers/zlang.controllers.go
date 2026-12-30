package controllers

import (
	"net/http"

	"zstudio/server/src/httpx"
	"zstudio/server/src/schema"
	"zstudio/server/src/services"
)

type ZLangController struct {
	Service *services.ZLangService
}

func NewZLangController(service *services.ZLangService) *ZLangController {
	return &ZLangController{Service: service}
}

func (c *ZLangController) CompileZLang(w http.ResponseWriter, r *http.Request) {
	body, err := httpx.ReadJSONBody(r)
	if err != nil {
		httpx.WriteError(w, httpx.AppError{Status: http.StatusBadRequest, Message: err.Error()})
		return
	}

	payload, validationError := schema.ValidateZLangPayload(body)
	if validationError != "" {
		httpx.WriteJSON(w, http.StatusBadRequest, map[string]any{
			"success": false,
			"error":   validationError,
		})
		return
	}

	result, runErr := c.Service.Run(r.Context(), payload.Code, payload.Stdin)
	if runErr != nil {
		httpx.WriteJSON(w, http.StatusBadRequest, map[string]any{
			"success":       false,
			"error":         runErr.Message,
			"programOutput": runErr.Output,
		})
		return
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"success":       true,
		"programOutput": result.Output,
		"time":          result.Duration.Seconds(),
	})
}
