package com.example.tasks;

import org.springframework.data.jpa.repository.JpaRepository;

/** save, findById, findAll and deleteById come from JpaRepository. */
public interface TaskRepository extends JpaRepository<Task, Long> { }
