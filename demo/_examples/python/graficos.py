# title: Gráficos con matplotlib

# %% Líneas
import matplotlib.pyplot as plt

meses = ["Ene", "Feb", "Mar", "Abr", "May", "Jun"]
ventas = [12, 18, 15, 22, 27, 25]

plt.plot(meses, ventas, marker="o")
plt.title("Ventas por mes")
plt.ylabel("Millones")
plt.show()

# %% Barras y torta
import matplotlib.pyplot as plt

areas = ["Auditoría", "Finanzas", "Tributaria"]
horas = [40, 65, 30]

fig, (izq, der) = plt.subplots(1, 2, figsize=(8, 3.5))
izq.bar(areas, horas)
izq.set_title("Horas")
der.pie(horas, labels=areas, autopct="%1.0f%%")
der.set_title("Distribución")
plt.show()
