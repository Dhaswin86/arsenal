package com.example.tasks;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/** One row in the TASK table. */
@Entity
public class Task {

    @Id
    @GeneratedValue
    private Long id;

    @NotBlank
    @Size(max = 120)
    private String title;

    private boolean done;

    private LocalDate dueDate;

    protected Task() { }          // JPA needs a no-arg constructor

    public Task(String title, boolean done, LocalDate dueDate) {
        this.title = title;
        this.done = done;
        this.dueDate = dueDate;
    }

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public boolean isDone() { return done; }
    public void setDone(boolean done) { this.done = done; }
    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
}
