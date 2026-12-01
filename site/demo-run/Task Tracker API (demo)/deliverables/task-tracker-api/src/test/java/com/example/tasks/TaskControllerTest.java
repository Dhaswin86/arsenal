package com.example.tasks;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(TaskController.class)
class TaskControllerTest {

    @Autowired MockMvc mvc;
    @MockitoBean TaskService service;

    @Test @DisplayName("GET /api/tasks returns 200 and a list")
    void listReturns200() throws Exception {
        when(service.findAll()).thenReturn(List.of(new Task("Write tests", false, null)));
        mvc.perform(get("/api/tasks"))
           .andExpect(status().isOk())
           .andExpect(jsonPath("$[0].title").value("Write tests"));
    }

    @Test @DisplayName("POST valid task returns 201 and Location")
    void createReturns201() throws Exception {
        when(service.create(any())).thenReturn(new Task("Write tests", false, null));
        mvc.perform(post("/api/tasks").contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Write tests\"}"))
           .andExpect(status().isCreated())
           .andExpect(header().exists("Location"));
    }

    @Test @DisplayName("POST blank title returns 400")
    void blankTitleReturns400() throws Exception {
        mvc.perform(post("/api/tasks").contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"\"}"))
           .andExpect(status().isBadRequest());
    }

    @Test @DisplayName("GET missing id returns 404")
    void missingReturns404() throws Exception {
        when(service.find(999L)).thenThrow(new TaskNotFoundException(999L));
        mvc.perform(get("/api/tasks/999")).andExpect(status().isNotFound());
    }

    @Test @DisplayName("PUT updates and returns 200")
    void updateReturns200() throws Exception {
        when(service.update(any(), any())).thenReturn(new Task("Write tests", true, null));
        mvc.perform(put("/api/tasks/1").contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Write tests\",\"done\":true}"))
           .andExpect(status().isOk())
           .andExpect(jsonPath("$.done").value(true));
    }

    @Test @DisplayName("DELETE returns 204, then 404")
    void deleteReturns204() throws Exception {
        mvc.perform(delete("/api/tasks/1")).andExpect(status().isNoContent());
        doThrow(new TaskNotFoundException(1L)).when(service).delete(1L);
        mvc.perform(delete("/api/tasks/1")).andExpect(status().isNotFound());
    }
}
