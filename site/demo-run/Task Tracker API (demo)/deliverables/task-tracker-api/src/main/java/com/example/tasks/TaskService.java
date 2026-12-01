package com.example.tasks;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TaskService {

    private final TaskRepository repo;

    public TaskService(TaskRepository repo) {
        this.repo = repo;
    }

    public List<Task> findAll() {
        return repo.findAll();
    }

    public Task find(Long id) {
        return repo.findById(id).orElseThrow(() -> new TaskNotFoundException(id));
    }

    public Task create(Task task) {
        return repo.save(task);
    }

    @Transactional
    public Task update(Long id, Task changes) {
        Task task = find(id);
        task.setTitle(changes.getTitle());
        task.setDone(changes.isDone());
        task.setDueDate(changes.getDueDate());
        return task;              // dirty checking writes it on commit
    }

    public void delete(Long id) {
        repo.delete(find(id));
    }
}
