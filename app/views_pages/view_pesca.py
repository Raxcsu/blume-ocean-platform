from django.shortcuts import render


def pesca(request):
    return render(request, "pesca/pesca.html")