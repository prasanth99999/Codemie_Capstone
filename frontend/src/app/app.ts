import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface Todo {
  id: number;
  title: string;
  completed: boolean;
}

@Component({
  imports: [FormsModule],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly http = inject(HttpClient);
  protected readonly todos = signal<Todo[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly loaded = signal(false);
  protected readonly remaining = computed(() => this.todos().filter(todo => !todo.completed).length);
  protected title = '';

  constructor() {
    this.load();
  }

  protected load(): void {
    this.busy.set(true);
    this.error.set('');
    this.http.get<Todo[]>('/api/todos').subscribe({
      next: todos => {
        this.todos.set(todos);
        this.loaded.set(true);
        this.busy.set(false);
      },
      error: () => this.fail('Could not load tasks. Make sure the backend is running.')
    });
  }

  protected add(): void {
    const title = this.title.trim();
    if (!title || this.busy()) return;

    this.busy.set(true);
    this.error.set('');
    this.http.post<Todo>('/api/todos', { title }).subscribe({
      next: todo => {
        this.todos.update(todos => [...todos, todo]);
        this.title = '';
        this.busy.set(false);
      },
      error: () => this.fail('Could not add the task. Please try again.')
    });
  }

  protected toggle(todo: Todo, completed: boolean): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.http.patch<Todo>(`/api/todos/${todo.id}`, { completed }).subscribe({
      next: updated => {
        this.todos.update(todos => todos.map(item => item.id === updated.id ? updated : item));
        this.busy.set(false);
      },
      error: () => this.fail('Could not update the task. Please try again.')
    });
  }

  protected remove(todo: Todo): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.http.delete<void>(`/api/todos/${todo.id}`).subscribe({
      next: () => {
        this.todos.update(todos => todos.filter(item => item.id !== todo.id));
        this.busy.set(false);
      },
      error: () => this.fail('Could not delete the task. Please try again.')
    });
  }

  private fail(message: string): void {
    this.error.set(message);
    this.busy.set(false);
  }
}
